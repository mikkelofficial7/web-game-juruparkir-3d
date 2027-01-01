// Every texture is painted on a canvas at startup: no image downloads, one
// consistent palette, and nothing with third-party licensing.

import type { Boutique } from '../geo/types';
import { paintCast, paintRoads, paintTrack, ROAD_SHEET } from './RoadArt';
import * as THREE from 'three';
import { seededRandom } from '../geo/geometry2d';
import { BRANDS, DECAL_COLS, DECAL_ROWS, DECALS, paintBadges } from './Brands';
import { LIGHT } from '../game/Light';
import { paintPatterns, PATTERN_SIZE } from './PatternArt';
import { paintPlaces, PLACE_SHEET } from './PlaceArt';
import { paintSale, SALE_SHEET } from './SaleArt';
import { paintServices, SERVICE_SHEET } from './ServiceArt';
import { paintTombs, TOMB_SHEET } from './TombArt';
import { FRONT_SHEET, paintFronts, paintShelves, type FrontKind } from './ShopArt';

type Paint = (ctx: CanvasRenderingContext2D, w: number, h: number, rnd: () => number) => void;

export function make(w: number, h: number, seed: number, paint: Paint, opts: { repeat?: boolean; srgb?: boolean } = {}): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  paint(ctx, w, h, seededRandom(seed));
  // Painted at full size (so every layout is the same), kept at the size of the
  // graphics preset: half size is a quarter of the GPU memory and upload time.
  let out = c;
  if (LIGHT.share < 1 && w * h > 256 * 256) {
    out = document.createElement('canvas');
    out.width = Math.round(w * LIGHT.share);
    out.height = Math.round(h * LIGHT.share);
    const o = out.getContext('2d')!;
    o.imageSmoothingQuality = 'high';
    o.drawImage(c, 0, 0, out.width, out.height);
  }
  const t = new THREE.CanvasTexture(out);
  if (opts.repeat !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (opts.srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = LIGHT.anisotropy;
  return t;
}

/** Tileable value noise added to each pixel. */
function grain(ctx: CanvasRenderingContext2D, w: number, h: number, rnd: () => number, fine: number, broad: number, cells = 8): void {
  const img = ctx.getImageData(0, 0, w, h);
  const layers = [cells, cells * 3].map((n) => ({ n, v: Array.from({ length: n * n }, () => rnd() - 0.5) }));
  const noise = (x: number, y: number) => {
    let s = 0;
    layers.forEach(({ n, v }, k) => {
      const fx = (x / w) * n, fy = (y / h) * n;
      const ix = Math.floor(fx), iy = Math.floor(fy);
      const tx = fx - ix, ty = fy - iy;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const at = (i: number, j: number) => v[((j + n) % n) * n + ((i + n) % n)];
      s += ((at(ix, iy) * (1 - sx) + at(ix + 1, iy) * sx) * (1 - sy) + (at(ix, iy + 1) * (1 - sx) + at(ix + 1, iy + 1) * sx) * sy) / (k + 1);
    });
    return s;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const d = noise(x, y) * broad + (rnd() - 0.5) * fine;
      const i = (y * w + x) * 4;
      img.data[i] += d;
      img.data[i + 1] += d;
      img.data[i + 2] += d;
    }
  }
  ctx.putImageData(img, 0, 0);
}

const fill = (ctx: CanvasRenderingContext2D, c: string, w: number, h: number) => {
  ctx.fillStyle = c;
  ctx.fillRect(0, 0, w, h);
};

/** Picked at random for shops without a name: none of a kind people walk into (clothes, shoes, a barber), as those have no door. */
export const SIGNS = [
  ['WARUNG BU TINI', 'Nasi Rames • Es Teh', '#c62828', '#ffffff'], ['BENGKEL JAYA MOTOR', 'Servis • Ganti Oli', '#0d47a1', '#ffeb3b'],
  ['TOKO SEMBAKO BERKAH', 'Beras • Gula • Minyak', '#1b7a3d', '#ffffff'], ['LAUNDRY KILAT', 'Kiloan 1 Hari Jadi', '#00838f', '#ffffff'],
  ['FOTOKOPI & ATK SINAR', 'Print • Jilid • Laminating', '#f5f5f5', '#c62828'], ['APOTEK SEHAT SELALU', 'Buka 07.00 – 22.00', '#ffffff', '#1b7a3d'],
  ['BAKSO PAK MIN', 'Urat • Telur • Halus', '#ffd54f', '#b71c1c'], ['SALON AYU', 'Potong • Creambath', '#ad1457', '#ffffff'],
  ['PULSA & KUOTA', 'Token Listrik • Top Up', '#e65100', '#ffffff'], ['AYAM GEPREK JUARA', 'Level 1 – 10', '#212121', '#ff9800'],
  ['KLINIK GIGI SENYUM', 'drg. praktik sore', '#e3f2fd', '#0d47a1'], ['RM. PADANG SARI RASO', 'Rendang • Gulai • Dendeng', '#7b1fa2', '#ffee58'],
  ['TOKO BANGUNAN MAJU', 'Semen • Cat • Pipa', '#37474f', '#ffca28'],
  ['TOKO PLASTIK RAPI', 'Kemasan • Gelas • Kantong', '#1a237e', '#ffffff'], ['TOKO KUE MANIS', 'Pesanan Snack Box', '#f8bbd0', '#880e4f'],
  ['MIE AYAM SUROSO', 'Pangsit • Bakso', '#2e7d32', '#ffeb3b'], ['OPTIK TERANG', 'Periksa Mata Gratis', '#ffffff', '#1565c0'],
  ['PENJAHIT RAPIH', 'Permak Jeans • Seragam', '#455a64', '#ffffff'],
  ['TOKO ELEKTRONIK ABADI', 'Service TV • Kulkas', '#b71c1c', '#ffffff'], ['SATE MADURA CAK DUL', 'Ayam • Kambing', '#fdd835', '#1b5e20'],
  ['AGEN GALON & GAS', 'Antar Gratis', '#0277bd', '#ffffff'],
];
/** Over the clothes and shoe shops people walk into (world/Shop), in the colours of their map marks; never picked at random. */
const SHOP_SIGNS = [['BUTIK & FASHION', 'Pakaian Pria • Wanita • Anak', '#590404', '#ffffff'], ['TOKO SEPATU', 'Sepatu • Sandal • Tas', '#696407', '#ffffff'], ['BARBERSHOP', 'Potong Rambut Pria', '#17181b', '#ffffff']];
/** The room behind each of those names; any other is a general store. */
const ROOMS: Array<[RegExp, FrontKind]> = [[/warung|bakso|ayam|padang|sate/i, 'resto'], [/kue|kopi/i, 'coffee'], [/sembako/i, 'mart']];
/** What stands behind the glass under sign `n`; none for a bank. */
export function frontOf(n: number): FrontKind | undefined {
  const i = ((n % SIGN_COUNT) + SIGN_COUNT) % SIGN_COUNT;
  return i < BRANDS.length ? BRANDS[i].front : ROOMS.find(([m]) => m.test(SIGNS[i - BRANDS.length][0]))?.[1] ?? 'store';
}


/** Sign atlas: look-alike brands first, then the independent shops. */
export const SIGN_COLS = 4;
export const SIGN_ROWS = 13;
/** Signs picked by number: the shop signs after them are not among these. */
export const SIGN_COUNT = BRANDS.length + SIGNS.length;
/** The cell of the sign over a clothes or shoe shop or a barber's. */
export const shopSign = (kind: Boutique): number => SIGN_COUNT + ['clothes', 'shoes', 'barber'].indexOf(kind);

const PACKS = [
  ['Indomia', '#e8262a', '#ffe000'], ['Teh Botul', '#b3121d', '#ffffff'], ['Chitoto', '#f6a800', '#7a1010'], ['Aque', '#dff0fb', '#0b4fa0'],
  ['Pocori Swet', '#0067b9', '#ffffff'], ['Bengbang', '#5a2a16', '#ffd23c'], ['Mi Sedep', '#f39a00', '#c4161c'], ['Ultra Milik', '#1560bd', '#ffffff'],
  ['Kapal Epi', '#a8201a', '#ffd23c'], ['Rinsu', '#1f3fa8', '#ffd23c'], ['Tango-o', '#7b2d8b', '#ffffff'], ['Silverquin', '#1b2a5c', '#d9dee6'],
];

export function createTextures() {
  const asphalt = make(512, 512, 11, (c, w, h, r) => {
    fill(c, '#85837f', w, h);
    for (let i = 0; i < 9; i++) {
      c.fillStyle = `rgba(${r() < 0.6 ? '45,45,48' : '150,148,142'},${0.05 + r() * 0.07})`;
      c.fillRect(r() * w * 0.8, r() * h * 0.8, 40 + r() * 100, 30 + r() * 90);
    }
    grain(c, w, h, r, 44, 26, 5);
    c.lineWidth = 1.2;
    for (let i = 0; i < 9; i++) {
      c.strokeStyle = 'rgba(38,38,40,0.45)';
      c.beginPath();
      let x = r() * w, y = r() * h;
      c.moveTo(x, y);
      let a = r() * 7;
      for (let k = 0; k < 14; k++) c.lineTo((x += Math.cos((a += (r() - 0.5) * 1.3)) * 11), (y += Math.sin(a) * 11));
      c.stroke();
    }
  });
  // What gathers in a parking bay, a quarter each: oil, tyre marks / dust, dry leaves and litter.
  const grime = make(1024, 1024, 61, (c, w, h, r) => {
    c.clearRect(0, 0, w, h);
    const q = w / 2;
    const part = (x: number, y: number, draw: () => void) => { c.save(); c.beginPath(); c.rect(x * q, y * q, q, q); c.clip(); c.translate(x * q, y * q); draw(); c.restore(); };
    const blot = (x: number, y: number, rad: number, col: string, a: number, flat = 1) => {
      const g = c.createRadialGradient(0, 0, 0, 0, 0, rad);
      g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(0.55, `rgba(${col},${a * 0.7})`); g.addColorStop(1, `rgba(${col},0)`);
      c.save(); c.translate(x, y); c.scale(1, flat); c.fillStyle = g; c.fillRect(-rad, -rad, rad * 2, rad * 2); c.restore();
    };
    part(0, 0, () => {
      for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = r() * r() * q * 0.3; blot(q / 2 + Math.cos(a) * d, q / 2 + Math.sin(a) * d, 18 + r() * 62, '20,18,17', 0.16 + r() * 0.2); }
      for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = q * (0.1 + r() * 0.34); blot(q / 2 + Math.cos(a) * d, q / 2 + Math.sin(a) * d, 2 + r() * 8, '16,15,14', 0.7); }
    });
    part(1, 0, () => {
      for (const x of [q * 0.13, q * 0.87]) for (let n = 0; n < 3; n++) {
        const o = (r() - 0.5) * 14, bend = (r() - 0.5) * 22, a = 0.1 + r() * 0.12;
        for (let y = 26; y < q - 26; y += 3) {
          const k = y / q, fade = Math.sin(k * Math.PI) ** 0.6 * (0.55 + r() * 0.45);
          for (let s = -3; s <= 3; s++) { c.fillStyle = `rgba(18,17,17,${a * fade * (s % 2 ? 1 : 0.55)})`; c.fillRect(x + o + bend * k * k + s * 5.4, y, 4.4, 3); }
        }
      }
    });
    part(0, 1, () => {
      // A drift: thick at one side, thinning out in streaks and single grains.
      for (let i = 0; i < 90; i++) { const y = q * (0.5 + (r() - 0.5) * r() * 0.8); blot(50 + r() * (q - 100), y, 26 + r() * 46, r() < 0.5 ? '172,156,128' : '148,133,108', 0.16 + r() * 0.14, 0.45); }
      for (let i = 0; i < 5200; i++) { const y = q * (0.5 + (r() - 0.5) * (0.2 + r() * 0.72)), x = 14 + r() * (q - 28), v = 95 + r() * 90, e = Math.min(1, Math.min(x, q - x) / 70); c.fillStyle = `rgba(${v},${v * 0.86},${v * 0.66},${(0.2 + r() * 0.5) * e})`; c.fillRect(x, y, 1 + r() * 2, 1 + r() * 2); }
    });
    part(1, 1, () => {
      for (let i = 0; i < 900; i++) { const v = 70 + r() * 90; c.fillStyle = `rgba(${v},${v * 0.88},${v * 0.7},${0.25 + r() * 0.4})`; const a = r() * 6.28, d = Math.sqrt(r()) * q * 0.46; c.fillRect(q / 2 + Math.cos(a) * d, q / 2 + Math.sin(a) * d, 1 + r() * 3, 1 + r() * 3); }
      for (let i = 0; i < 17; i++) {
        const a = r() * 6.28, d = Math.sqrt(r()) * q * 0.4; c.save(); c.translate(q / 2 + Math.cos(a) * d, q / 2 + Math.sin(a) * d); c.rotate(r() * 6.28);
        const l = 13 + r() * 13; c.fillStyle = ['#7a5a2c', '#94702f', '#5f4a26', '#6f7434'][Math.floor(r() * 4)]; c.beginPath(); c.moveTo(-l, 0); c.quadraticCurveTo(0, -l * 0.55, l, 0); c.quadraticCurveTo(0, l * 0.55, -l, 0); c.fill();
        c.strokeStyle = 'rgba(40,28,12,0.6)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-l, 0); c.lineTo(l * 1.2, 0); c.stroke(); c.restore();
      }
    });
  }, { repeat: false });
  const paving = make(256, 256, 12, (c, w, h, r) => {
    fill(c, '#8d8982', w, h);
    for (let y = 0; y < 16; y++) {
      for (let x = -1; x < 8; x++) {
        const v = 168 + (r() - 0.5) * 34;
        c.fillStyle = `rgb(${v},${v - 4},${v - 12})`;
        c.fillRect(x * 32 + (y % 2) * 16 + 1, y * 16 + 1, 30, 14);
      }
    }
    grain(c, w, h, r, 26, 18, 4);
  });
  // Small stones set in fans, row over row (the square round Monas): 4 m to a side.
  const setts = make(512, 512, 47, (c, w, h, r) => {
    fill(c, '#4a4744', w, h);
    const R = 128, rows = 8, half = R / 2;
    // From the back row to the front one, each fan covering the feet of the two behind it.
    for (let j = -1; j <= h / half + 2; j++) for (let i = -1; i <= w / R + 1; i++) {
      const cx = i * R + (j % 2 ? half : 0), cy = j * half;
      const rnd = seededRandom((((j % (h / half)) + h / half) % (h / half)) * 31 + (((i % (w / R)) + w / R) % (w / R)) * 7 + 3);
      for (let k = rows; k > 0; k--) {
        const outer = (k / rows) * half * 1.42, inner = ((k - 1) / rows) * half * 1.42, n = Math.max(3, Math.round(k * 2.6));
        for (let q = 0; q < n; q++) {
          const [a0, a1] = [Math.PI + (q / n) * Math.PI, Math.PI + ((q + 1) / n) * Math.PI], v = 112 + rnd() * 46, pad = 1.1;
          c.fillStyle = '#4a4744';
          c.beginPath(); c.arc(cx, cy, outer, a0, a1); c.arc(cx, cy, inner, a1, a0, true); c.closePath(); c.fill();
          c.fillStyle = `rgb(${v},${v - 3},${v - 9})`;
          const da = pad / Math.max(6, (outer + inner) / 2);
          c.beginPath(); c.arc(cx, cy, outer - pad, a0 + da, a1 - da); c.arc(cx, cy, Math.max(0.1, inner + pad * 0.4), a1 - da, a0 + da, true); c.closePath(); c.fill();
        }
      }
    }
    grain(c, w, h, r, 20, 18, 4);
  });
  const grass = make(512, 512, 14, (c, w, h, r) => {
    fill(c, '#66803f', w, h);
    for (let i = 0; i < 14000; i++) {
      const g = 100 + r() * 70;
      c.strokeStyle = `rgba(${g * (0.62 + r() * 0.2)},${g},${g * 0.38},0.55)`;
      const x = r() * w, y = r() * h;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + (r() - 0.5) * 5, y - 3 - r() * 5);
      c.stroke();
    }
    grain(c, w, h, r, 14, 34, 5);
  });
  const plaster = make(512, 512, 15, (c, w, h, r) => {
    fill(c, '#e9e9e9', w, h);
    // Only the trowelled grain: rain streaks and dirt come from the shader (SurfaceSkin).
    grain(c, w, h, r, 9, 20, 5);
  });
  const tiles = make(256, 256, 16, (c, w, h, r) => {
    fill(c, '#8a8a8a', w, h);
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const v = 178 + (r() - 0.5) * 60;
        const g = c.createLinearGradient(x * 32, 0, x * 32 + 32, 0);
        g.addColorStop(0, `rgb(${v * 0.55},${v * 0.55},${v * 0.55})`);
        g.addColorStop(0.4, `rgb(${v * 1.12},${v * 1.12},${v * 1.12})`);
        g.addColorStop(1, `rgb(${v * 0.75},${v * 0.75},${v * 0.75})`);
        c.fillStyle = g;
        c.fillRect(x * 32, y * 32, 32, 32);
        c.fillStyle = 'rgba(20,16,14,0.5)';
        c.fillRect(x * 32, y * 32 + 27, 32, 5);
      }
    }
    grain(c, w, h, r, 20, 26, 4);
  });
  const metal = make(128, 128, 17, (c, w, h, r) => {
    for (let y = 0; y < h; y += 16) {
      const g = c.createLinearGradient(0, y, 0, y + 16);
      g.addColorStop(0, '#8e8e8e');
      g.addColorStop(0.35, '#f2f2f2');
      g.addColorStop(0.8, '#c4c4c4');
      g.addColorStop(1, '#6b6b6b');
      c.fillStyle = g;
      c.fillRect(0, y, w, 16);
    }
    grain(c, w, h, r, 10, 14, 4);
  });
  // A spray of small leaves on twigs, ragged at the edge so that overlapping
  // cards never add up to a smooth ball.
  const leaves = make(512, 512, 18, (c, w, h, r) => {
    c.clearRect(0, 0, w, h);
    const leaf = (x: number, y: number, a: number, l: number, v: number) => {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      const warm = r();
      c.fillStyle = `rgb(${(58 + warm * 34) * v},${(84 + warm * 18) * v},${(34 + warm * 8) * v})`;
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(l * 0.45, -l * 0.3, l, 0);
      c.quadraticCurveTo(l * 0.45, l * 0.3, 0, 0);
      c.fill();
      c.strokeStyle = `rgba(150,165,95,${0.3 * v})`;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(l * 0.9, 0);
      c.stroke();
      c.restore();
    };
    for (let i = 0; i < 30; i++) {
      // Twigs from the middle outward, some much shorter: a ragged outline.
      const a = (i / 30) * Math.PI * 2 + (r() - 0.5) * 0.35;
      const len = w * (0.2 + 0.29 * Math.sqrt(r()));
      const bend = (r() - 0.5) * 0.9;
      const v0 = 0.5 + r() * 0.65;
      for (let t = 0.08; t < 1; t += 0.085) {
        const d = len * t, q = a + bend * t;
        const x = w / 2 + Math.cos(q) * d, y = h / 2 + Math.sin(q) * d;
        for (const s of [-1, 1]) leaf(x, y, q + s * (0.65 + r() * 0.5), 24 + r() * 15, v0 * (0.8 + r() * 0.4));
      }
      leaf(w / 2 + Math.cos(a + bend) * len, h / 2 + Math.sin(a + bend) * len, a + bend, 30, v0);
    }
  }, { repeat: false });
  const frond = make(128, 512, 19, (c, w, h, r) => {
    c.clearRect(0, 0, w, h);
    c.lineCap = 'round';
    for (let y = 16; y < h - 6; y += 6) {
      const t = y / h;
      const l = 58 * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.12)) + 4;
      const v = 0.75 + r() * 0.4;
      c.strokeStyle = `rgb(${96 * v},${132 * v},${54 * v})`;
      c.lineWidth = 4.4;
      for (const s of [-1, 1]) {
        c.beginPath();
        c.moveTo(w / 2, y);
        c.quadraticCurveTo(w / 2 + s * l * 0.6, y - 10, w / 2 + s * l, y - 30 + r() * 8);
        c.stroke();
      }
    }
    c.strokeStyle = '#8d8a4e';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(w / 2, h);
    c.lineTo(w / 2, 6);
    c.stroke();
  }, { repeat: false });

  const patterns = make(PATTERN_SIZE, PATTERN_SIZE, 22, paintPatterns, { repeat: false });
  const places = make(PLACE_SHEET[0], PLACE_SHEET[1], 21, paintPlaces, { repeat: false });
  const sale = make(SALE_SHEET[0], SALE_SHEET[1], 23, paintSale, { repeat: false });
  const tombs = make(TOMB_SHEET.cols * TOMB_SHEET.cell, TOMB_SHEET.rows * TOMB_SHEET.cell, 24, paintTombs, { repeat: false });
  const roads = make(ROAD_SHEET[0], ROAD_SHEET[1], 25, paintRoads, { repeat: false });
  const services = make(SERVICE_SHEET[0], SERVICE_SHEET[1], 28, paintServices, { repeat: false });
  const track = make(256, 256, 26, paintTrack);
  const cast = make(512, 512, 27, paintCast);
  const signs = make(4096, 2048, 20, (c, w, h) => {
    const cw = w / SIGN_COLS, ch = h / SIGN_ROWS;
    BRANDS.forEach((b, i) => {
      c.save();
      c.translate(Math.floor(i / SIGN_ROWS) * cw, (i % SIGN_ROWS) * ch);
      c.beginPath();
      c.rect(0, 0, cw, ch);
      c.clip();
      b.paint(c, cw, ch);
      c.restore();
    });
    [...SIGNS, ...SHOP_SIGNS].forEach(([name, sub, bg, fg], k) => {
      const i = k + BRANDS.length;
      const x = Math.floor(i / SIGN_ROWS) * cw, y = (i % SIGN_ROWS) * ch;
      c.fillStyle = bg;
      c.fillRect(x, y, cw, ch);
      c.fillStyle = fg;
      c.globalAlpha = 0.9;
      c.fillRect(x, y + ch - 10, cw, 10);
      c.globalAlpha = 1;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      let size = 86;
      do c.font = `800 ${size}px "Arial Narrow", Arial, sans-serif`;
      while (c.measureText(name).width > cw - 70 && (size -= 4) > 30);
      c.fillText(name, x + cw / 2, y + ch * 0.41);
      c.font = '600 36px Arial, sans-serif';
      c.fillText(sub, x + cw / 2, y + ch * 0.79);
    });
  }, { repeat: false });

  const decals = make(2048, 2048, 24, (c, w, h) => {
    const cw = w / DECAL_COLS, ch = h / DECAL_ROWS;
    Object.values(DECALS).forEach((paint, i) => {
      c.save();
      c.translate((i % DECAL_COLS) * cw, Math.floor(i / DECAL_COLS) * ch);
      c.beginPath();
      c.rect(0, 0, cw, ch);
      c.clip();
      paint(c, cw, ch);
      c.restore();
    });
    paintBadges(c, w, h);
  }, { repeat: false });

  // Stocked shelves inside a shop, and whole shop fronts with the room behind the glass.
  const shelves = make(1024, 512, 21, paintShelves);
  const fronts = make(FRONT_SHEET[0], FRONT_SHEET[1], 23, paintFronts, { repeat: false });

  const plates = make(512, 512, 22, (c, w, h, r) => {
    const L = 'ABDEFGHJKLNPRSTUVWXYZ';
    const l = () => L[Math.floor(r() * L.length)];
    // Sixteen private plates, then sixteen of public transport: black on yellow.
    for (let i = 0; i < 32; i++) {
      const x = (i % 4) * 128, y = Math.floor(i / 4) * 64;
      c.fillStyle = i < 16 ? '#f4f4f1' : '#f6bd0a';
      c.fillRect(x, y, 128, 64);
      c.strokeStyle = '#111';
      c.lineWidth = 3;
      c.strokeRect(x + 4, y + 4, 120, 56);
      c.fillStyle = '#111';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = 'bold 27px Arial';
      c.fillText(`${i < 16 ? 'BDFB'[i % 4] : 'B'} ${1000 + Math.floor(r() * 8999)} ${l()}${l()}`, x + 64, y + 28, 108);
      c.font = '13px Arial';
      c.fillText('09 · 29', x + 64, y + 50);
    }
  }, { repeat: false });

  const blob = make(128, 128, 23, (c) => {
    const g = c.createRadialGradient(64, 64, 8, 64, 64, 62);
    g.addColorStop(0, 'rgba(0,0,0,0.9)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.55)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  }, { repeat: false });

  const glow = make(128, 128, 25, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 63);
    for (const [at, k] of [[0, 1], [0.15, 0.72], [0.35, 0.36], [0.6, 0.12], [1, 0]]) g.addColorStop(at, `rgba(255,255,255,${k})`);
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  }, { repeat: false });

  // --- Trunks and posts. Light and neutral: the vertex colour of each prop
  // tints them, so one texture serves every kind of tree or pole. Tube UVs
  // run once around (u) and in metres along (v); v = 0 is the foot.

  /** Draw something at x and again one width over either side, so it wraps around a trunk. */
  const wrapX = (w: number, x: number, draw: (x: number) => void) => [x - w, x, x + w].forEach(draw);

  // Bark: plates split by deep, wavy vertical fissures, with lichen here and there.
  const bark = make(256, 512, 31, (c, w, h, r) => {
    fill(c, '#d9d4cc', w, h);
    grain(c, w, h, r, 30, 46, 6);
    // Raised plates, lighter in the middle.
    for (let i = 0; i < 70; i++) {
      const x = r() * w, y = r() * h, pw = 14 + r() * 22, ph = 30 + r() * 70;
      wrapX(w, x, (px) => {
        const g = c.createLinearGradient(px - pw / 2, 0, px + pw / 2, 0);
        g.addColorStop(0, 'rgba(255,250,240,0)');
        g.addColorStop(0.5, `rgba(255,250,240,${0.1 + r() * 0.12})`);
        g.addColorStop(1, 'rgba(255,250,240,0)');
        c.fillStyle = g;
        c.fillRect(px - pw / 2, y, pw, ph);
        c.fillRect(px - pw / 2, y - h, pw, ph);
      });
    }
    // Fissures: dark wavy lines from bottom to top, joining and parting.
    for (let i = 0; i < 38; i++) {
      const x0 = (i / 38) * w + r() * 8;
      const width = 0.8 + r() * 2.2;
      wrapX(w, x0, (sx) => {
        c.strokeStyle = `rgba(62,50,40,${0.14 + r() * 0.3})`;
        c.lineWidth = width;
        // Wander built from whole waves over the height, so the line meets itself
        // where the texture repeats: no seam up the trunk.
        const k1 = 1 + Math.floor(r() * 3), k2 = 3 + Math.floor(r() * 4);
        const p1 = r() * 7, p2 = r() * 7, a1 = 3 + r() * 5, a2 = 1 + r() * 2.5;
        const at = (y: number) => sx + a1 * Math.sin((y / h) * Math.PI * 2 * k1 + p1) + a2 * Math.sin((y / h) * Math.PI * 2 * k2 + p2);
        c.beginPath();
        c.moveTo(at(0), 0);
        for (let y = 8; y <= h; y += 8) c.lineTo(at(y), y);
        c.stroke();
      });
    }
    // Short cross cracks.
    for (let i = 0; i < 90; i++) {
      const x = r() * w, y = r() * h;
      c.strokeStyle = `rgba(55,44,34,${0.3 + r() * 0.3})`;
      c.lineWidth = 1 + r() * 1.5;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + (r() - 0.5) * 16, y + (r() - 0.5) * 5);
      c.stroke();
    }
    // Lichen: pale grey-green blots.
    for (let i = 0; i < 26; i++) {
      const x = r() * w, y = r() * h, s = 4 + r() * 12;
      c.fillStyle = `rgba(${200 + r() * 30},${215 + r() * 25},${185 + r() * 20},${0.25 + r() * 0.3})`;
      wrapX(w, x, (px) => {
        c.beginPath();
        c.ellipse(px, y, s, s * (0.6 + r() * 0.5), r() * 3, 0, Math.PI * 2);
        c.fill();
      });
    }
  });
  bark.repeat.set(1, 0.7);

  // Palm trunk: rings of old leaf scars, a little ragged, close together.
  const palmBark = make(128, 256, 32, (c, w, h, r) => {
    fill(c, '#d6cfc4', w, h);
    grain(c, w, h, r, 24, 30, 4);
    const rings = 8;
    for (let i = 0; i < rings; i++) {
      const y = (i / rings) * h;
      const g = c.createLinearGradient(0, y - 4, 0, y + 12);
      g.addColorStop(0, 'rgba(60,48,38,0)');
      g.addColorStop(0.3, 'rgba(60,48,38,0.6)');
      g.addColorStop(1, 'rgba(60,48,38,0)');
      c.fillStyle = g;
      c.fillRect(0, y - 4, w, 16);
      // Ragged edge of each scar.
      for (let x = 0; x < w; x += 3) {
        c.fillStyle = `rgba(50,40,32,${0.3 + r() * 0.4})`;
        c.fillRect(x, y + 1 + r() * 4, 2, 2 + r() * 3);
      }
    }
    for (let i = 0; i < 120; i++) {
      c.fillStyle = `rgba(70,58,46,${0.15 + r() * 0.2})`;
      c.fillRect(r() * w, r() * h, 1, 4 + r() * 10);
    }
  });
  palmBark.repeat.set(2, 1.1);

  // Banana pseudostem: long fibres, with browned, dried sheath streaks.
  const stem = make(128, 256, 33, (c, w, h, r) => {
    fill(c, '#e4ead8', w, h);
    grain(c, w, h, r, 16, 22, 4);
    for (let i = 0; i < 160; i++) {
      const x = r() * w;
      c.strokeStyle = `rgba(${r() < 0.5 ? '90,110,60' : '250,255,235'},${0.12 + r() * 0.18})`;
      c.lineWidth = 0.6 + r();
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + (r() - 0.5) * 4, h);
      c.stroke();
    }
    // Dry brown sheaths peeling down the stem.
    for (let i = 0; i < 6; i++) {
      const x = r() * w, sw = 8 + r() * 20, y = r() * h * 0.6, l = 60 + r() * 160;
      const g = c.createLinearGradient(0, y, 0, y + l);
      g.addColorStop(0, 'rgba(120,88,50,0)');
      g.addColorStop(0.3, `rgba(120,88,50,${0.5 + r() * 0.3})`);
      g.addColorStop(1, 'rgba(120,88,50,0.1)');
      c.fillStyle = g;
      wrapX(w, x, (px) => c.fillRect(px, y, sw, l));
    }
  });
  stem.repeat.set(1, 0.5);

  // Spun-concrete utility pole, mapped once over its whole height: a muddy
  // splash at the foot, rain streaks from the top, a seam, and the bills and
  // stickers every Jakarta pole collects at eye level.
  const concrete = make(256, 1024, 34, (c, w, h, r) => {
    fill(c, '#e2dfd8', w, h);
    grain(c, w, h, r, 22, 30, 6);
    const yAt = (m: number) => h - (m / 9.4) * h; // metres above the ground to canvas y
    // Rain streaks running down from the top.
    for (let i = 0; i < 40; i++) {
      const x = r() * w, y = r() * h * 0.6, l = 80 + r() * 380;
      const g = c.createLinearGradient(0, y, 0, y + l);
      g.addColorStop(0, `rgba(90,88,80,${0.12 + r() * 0.14})`);
      g.addColorStop(1, 'rgba(90,88,80,0)');
      c.fillStyle = g;
      wrapX(w, x, (px) => c.fillRect(px, y, 2 + r() * 6, l));
    }
    // Mould seam along one side.
    c.fillStyle = 'rgba(120,116,108,0.35)';
    c.fillRect(w * 0.5, 0, 2, h);
    // Mud and grime splashed up from the road.
    const foot = c.createLinearGradient(0, yAt(0.9), 0, h);
    foot.addColorStop(0, 'rgba(92,80,62,0)');
    foot.addColorStop(0.6, 'rgba(92,80,62,0.4)');
    foot.addColorStop(1, 'rgba(70,60,46,0.75)');
    c.fillStyle = foot;
    c.fillRect(0, yAt(0.9), w, h - yAt(0.9));
    for (let i = 0; i < 160; i++) {
      c.fillStyle = `rgba(80,68,52,${0.2 + r() * 0.35})`;
      c.fillRect(r() * w, yAt(r() ** 2 * 1.1), 1 + r() * 3, 1 + r() * 3);
    }
    // Torn paper bills and stickers between knee and head height.
    const stickers = ['SEDOT WC', 'LES PRIVAT', 'SERVIS AC', 'KOS PUTRI', 'BADUT ULTAH', 'TERIMA KOS'];
    const cols = [['#f4e04d', '#222'], ['#ffffff', '#c62828'], ['#e53935', '#fff'], ['#e8f5e9', '#1b5e20'], ['#1565c0', '#fff']];
    for (let i = 0; i < 11; i++) {
      const sw = 26 + r() * 34, sh = 16 + r() * 30;
      const x = r() * (w - sw), y = yAt(0.6 + r() * 1.8) - sh;
      const old = r() < 0.45; // weathered scrap: pale, half torn away
      const [bg, fg] = cols[Math.floor(r() * cols.length)];
      c.globalAlpha = old ? 0.35 + r() * 0.2 : 0.85;
      c.fillStyle = old ? '#f2efe6' : bg;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + sw, y + (r() - 0.5) * 3);
      c.lineTo(x + sw - (old ? r() * sw * 0.5 : 0), y + sh);
      c.lineTo(x + (old ? r() * 8 : 0), y + sh - (old ? r() * sh * 0.4 : 0));
      c.fill();
      if (!old) {
        c.fillStyle = fg;
        c.font = `bold ${Math.floor(sh * 0.32)}px sans-serif`;
        c.textAlign = 'center';
        c.fillText(stickers[Math.floor(r() * stickers.length)], x + sw / 2, y + sh * 0.45, sw - 4);
        c.font = `${Math.floor(sh * 0.22)}px sans-serif`;
        c.fillText('08xx-xxxx', x + sw / 2, y + sh * 0.8, sw - 4);
      }
      c.globalAlpha = 1;
    }
  });
  concrete.repeat.set(1, 1 / 9.4);

  // Galvanised steel lamp post: mottled zinc spangle, a little rust low down.
  const galv = make(128, 512, 35, (c, w, h, r) => {
    fill(c, '#e6e8ea', w, h);
    for (let i = 0; i < 900; i++) {
      const v = 200 + r() * 55;
      c.fillStyle = `rgba(${v},${v + 2},${v + 5},0.35)`;
      const s = 2 + r() * 7;
      c.fillRect(r() * w, r() * h, s, s * (0.6 + r()));
    }
    grain(c, w, h, r, 14, 18, 5);
    const yAt = (m: number) => h - (m / 7) * h;
    const foot = c.createLinearGradient(0, yAt(0.7), 0, h);
    foot.addColorStop(0, 'rgba(120,80,48,0)');
    foot.addColorStop(1, 'rgba(120,80,48,0.55)');
    c.fillStyle = foot;
    c.fillRect(0, yAt(0.7), w, h - yAt(0.7));
    for (let i = 0; i < 22; i++) {
      c.fillStyle = `rgba(${130 + r() * 40},${70 + r() * 25},${40},${0.2 + r() * 0.3})`;
      c.beginPath();
      c.arc(r() * w, yAt(r() ** 3 * 1.2), 0.6 + r() * 1.6, 0, Math.PI * 2);
      c.fill();
    }
  });
  galv.repeat.set(1, 1 / 7);

  // Front door of a house: a solid timber door with six raised panels, wood
  // grain under the varnish, a lever handle and keyhole, scuffs at the foot.
  // Painted light: the door's wood colour comes from the vertex colour.
  const door = make(256, 512, 41, (c, w, h, r) => {
    c.fillStyle = '#ece4d8';
    c.fillRect(0, 0, w, h);
    // Grain: long wavy strokes running up the door.
    for (let i = 0; i < 70; i++) {
      const x = r() * w;
      c.strokeStyle = `rgba(90,60,35,${0.05 + r() * 0.1})`;
      c.lineWidth = 0.6 + r() * 1.6;
      c.beginPath();
      c.moveTo(x, 0);
      for (let y = 0; y <= h; y += 32) c.lineTo(x + Math.sin(y * 0.02 + i) * (2 + r() * 3), y);
      c.stroke();
    }
    // Six raised panels: lit top-left edges, shadowed bottom-right.
    const cols = [[22, 118], [138, 234]];
    const rows = [[28, 140], [168, 330], [358, 480]];
    for (const [x0, x1] of cols) for (const [y0, y1] of rows) {
      c.fillStyle = 'rgba(0,0,0,0.05)';
      c.fillRect(x0, y0, x1 - x0, y1 - y0);
      c.fillStyle = 'rgba(255,255,255,0.35)';
      c.fillRect(x0, y0, x1 - x0, 4);
      c.fillRect(x0, y0, 4, y1 - y0);
      c.fillStyle = 'rgba(40,25,10,0.35)';
      c.fillRect(x0, y1 - 4, x1 - x0, 4);
      c.fillRect(x1 - 4, y0, 4, y1 - y0);
      c.strokeStyle = 'rgba(40,25,10,0.25)';
      c.lineWidth = 2;
      c.strokeRect(x0 + 12, y0 + 12, x1 - x0 - 24, y1 - y0 - 24);
    }
    // Lever handle and keyhole plate.
    c.fillStyle = '#d8c58a';
    c.fillRect(204, 238, 14, 52);
    c.fillRect(180, 244, 36, 9);
    c.fillStyle = '#2a2016';
    c.beginPath();
    c.arc(211, 274, 3.5, 0, Math.PI * 2);
    c.fill();
    c.fillRect(209.5, 274, 3, 8);
    // Scuffs and dirt at the foot where it is kicked open.
    const g = c.createLinearGradient(0, h - 60, 0, h);
    g.addColorStop(0, 'rgba(60,45,30,0)');
    g.addColorStop(1, 'rgba(60,45,30,0.35)');
    c.fillStyle = g;
    c.fillRect(0, h - 60, w, 60);
    grain(c, w, h, r, 8, 10, 6);
  }, { repeat: false });

  // Wrought-iron house gate (pagar besi): frame, rails, upright bars with
  // spear tips, a band of scrolls, a plate across the bottom for privacy,
  // rust where paint has worn. Transparent between the bars.
  const gate = make(512, 256, 43, (c, w, h, r) => {
    c.clearRect(0, 0, w, h);
    const iron = (x: number, y: number, ww: number, hh: number) => {
      c.fillStyle = '#b4b6b8';
      c.fillRect(x, y, ww, hh);
      c.fillStyle = 'rgba(255,255,255,0.35)';
      if (ww < hh) c.fillRect(x, y, Math.max(1, ww * 0.35), hh);
      else c.fillRect(x, y, ww, Math.max(1, hh * 0.35));
    };
    const plateTop = h * 0.62;
    // Bottom plate.
    c.fillStyle = '#a9abad';
    c.fillRect(6, plateTop, w - 12, h - plateTop - 6);
    for (let x = 6; x < w - 6; x += 32) {
      c.fillStyle = 'rgba(0,0,0,0.12)';
      c.fillRect(x, plateTop, 2, h - plateTop - 6);
    }
    // Upright bars with spear tips above the top rail.
    for (let x = 14; x < w - 10; x += 16) {
      iron(x, 18, 5, plateTop - 18);
      c.fillStyle = '#b4b6b8';
      c.beginPath();
      c.moveTo(x - 3, 20);
      c.lineTo(x + 2.5, 4);
      c.lineTo(x + 8, 20);
      c.fill();
    }
    // Scroll band between two rails.
    c.strokeStyle = '#b4b6b8';
    c.lineWidth = 3.5;
    for (let x = 22; x < w - 20; x += 32) {
      c.beginPath();
      c.arc(x + 8, 62, 9, 0, Math.PI * 2);
      c.stroke();
    }
    // Frame and rails.
    iron(0, 0, 8, h);
    iron(w - 8, 0, 8, h);
    iron(0, h - 8, w, 8);
    iron(0, 20, w, 7);
    iron(0, 48, w, 5);
    iron(0, 76, w, 5);
    iron(0, plateTop - 4, w, 8);
    // Rust: worn spots and streaks running down from the rails.
    const img = c.getImageData(0, 0, w, h);
    for (let i = 0; i < 520; i++) {
      const x = Math.floor(r() * w);
      const y0 = Math.floor(r() * h);
      const len = r() < 0.3 ? 4 + r() * 22 : 1 + r() * 3;
      for (let y = y0; y < Math.min(h, y0 + len); y++) {
        for (let dx = 0; dx < 2; dx++) {
          const k = (y * w + Math.min(w - 1, x + dx)) * 4;
          if (img.data[k + 3] < 10) continue;
          const t = 0.35 + r() * 0.4;
          img.data[k] = img.data[k] * (1 - t) + 150 * t;
          img.data[k + 1] = img.data[k + 1] * (1 - t) + 78 * t;
          img.data[k + 2] = img.data[k + 2] * (1 - t) + 40 * t;
        }
      }
    }
    c.putImageData(img, 0, 0);
  }, { repeat: false });

  // Closed rolling shutter (rolling door) of a shop-house: thin slats, a
  // pull handle and two padlocks at the foot, rust and dirt splashed up from
  // the street, faded flyers.
  const shutter = make(256, 512, 47, (c, w, h, r) => {
    for (let y = 0; y < h; y += 10) {
      const g = c.createLinearGradient(0, y, 0, y + 10);
      g.addColorStop(0, '#8a8a8a');
      g.addColorStop(0.3, '#f0f0f0');
      g.addColorStop(0.75, '#c8c8c8');
      g.addColorStop(1, '#6e6e6e');
      c.fillStyle = g;
      c.fillRect(0, y, w, 10);
    }
    // Bottom rail with handle and padlocks.
    c.fillStyle = '#7a7c7e';
    c.fillRect(0, h - 22, w, 22);
    c.fillStyle = '#4a4c4e';
    c.fillRect(w / 2 - 26, h - 44, 52, 8);
    for (const x of [26, w - 40]) {
      c.fillStyle = '#c9a23a';
      c.fillRect(x, h - 30, 14, 16);
      c.strokeStyle = '#8f8f8f';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(x + 7, h - 30, 5, Math.PI, 0);
      c.stroke();
    }
    // Faded flyers stuck on and torn.
    for (let i = 0; i < 3; i++) {
      const fx = 20 + r() * (w - 90), fy = 120 + r() * 220;
      c.fillStyle = ['rgba(240,235,200,0.55)', 'rgba(200,225,240,0.5)', 'rgba(245,210,200,0.5)'][i];
      c.fillRect(fx, fy, 48 + r() * 20, 34 + r() * 20);
      c.fillStyle = 'rgba(60,60,60,0.35)';
      for (let k = 0; k < 4; k++) c.fillRect(fx + 5, fy + 6 + k * 7, 30 + r() * 15, 2);
    }
    // Dirt splashed up from the street, rust streaks from the slat joints.
    const g = c.createLinearGradient(0, h - 140, 0, h);
    g.addColorStop(0, 'rgba(70,55,40,0)');
    g.addColorStop(1, 'rgba(70,55,40,0.45)');
    c.fillStyle = g;
    c.fillRect(0, h - 140, w, 140);
    for (let i = 0; i < 40; i++) {
      c.fillStyle = `rgba(140,72,36,${0.12 + r() * 0.2})`;
      c.fillRect(r() * w, r() * h, 1.5, 6 + r() * 30);
    }
    grain(c, w, h, r, 8, 12, 6);
  }, { repeat: false });

  // Side of the parking post (pos parkir): blue-painted steel sheet over a
  // frame, a stencilled PARKIR sign and a tariff card, stickers, dents, chipped
  // paint and rust creeping up from the ground. The box maps 1.5 m wide to the
  // full width and 1.1 m high to the lower 73 % of the height.
  const booth = make(512, 512, 53, (c, w, h, r) => {
    c.fillStyle = '#1f5aa6';
    c.fillRect(0, 0, w, h);
    const top = h * 0.27; // above this is never seen
    // Sheet seams and the frame round the edge.
    c.fillStyle = '#17467f';
    for (const x of [0, w / 2 - 3, w - 8]) c.fillRect(x, top, 8, h - top);
    c.fillRect(0, top, w, 10);
    c.fillRect(0, h - 18, w, 18);
    c.fillStyle = 'rgba(255,255,255,0.12)';
    for (const x of [8, w / 2 + 5]) c.fillRect(x, top + 10, 3, h - top - 28);
    // Rivets along the frame.
    c.fillStyle = '#9fb5cf';
    for (let x = 18; x < w; x += 40) for (const y of [top + 5, h - 9]) c.fillRect(x, y, 3, 3);
    // Stencilled PARKIR in white, a little worn.
    c.fillStyle = '#f3f1ea';
    c.font = '900 64px Arial, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('PARKIR', w * 0.5, top + 70);
    c.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 260; i++) {
      c.fillStyle = `rgba(0,0,0,${0.3 + r() * 0.6})`;
      c.fillRect(w * 0.2 + r() * w * 0.6, top + 40 + r() * 60, 1 + r() * 3, 1 + r() * 3);
    }
    c.globalCompositeOperation = 'source-over';
    // Tariff card.
    c.fillStyle = '#f5f0dc';
    c.fillRect(w * 0.58, top + 130, 150, 100);
    c.fillStyle = '#c62b2b';
    c.fillRect(w * 0.58, top + 130, 150, 22);
    c.fillStyle = '#2a2a2a';
    c.font = '700 15px Arial, sans-serif';
    c.textAlign = 'left';
    c.fillText('TARIF PARKIR', w * 0.58 + 10, top + 142);
    c.font = '600 14px Arial, sans-serif';
    c.fillText('Motor   Rp 2.000', w * 0.58 + 10, top + 172);
    c.fillText('Mobil   Rp 5.000', w * 0.58 + 10, top + 195);
    c.fillText('Truk    Rp 10.000', w * 0.58 + 10, top + 218);
    // Stickers and an old flyer.
    for (let i = 0; i < 5; i++) {
      c.fillStyle = ['#e8c23a', '#f2f2f2', '#d8443a', '#3aa857', '#f08a2a'][i];
      const sx = 30 + r() * (w * 0.45), sy = top + 140 + r() * 150;
      c.fillRect(sx, sy, 22 + r() * 30, 14 + r() * 18);
    }
    // Chipped paint showing grey primer, dents as soft dark patches.
    for (let i = 0; i < 70; i++) {
      c.fillStyle = `rgba(150,150,145,${0.5 + r() * 0.4})`;
      c.fillRect(r() * w, top + r() * (h - top), 2 + r() * 7, 2 + r() * 5);
    }
    for (let i = 0; i < 6; i++) {
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 30);
      g.addColorStop(0, 'rgba(0,0,0,0.18)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.save();
      c.translate(r() * w, top + 60 + r() * (h - top - 120));
      c.fillStyle = g;
      c.fillRect(-30, -30, 60, 60);
      c.restore();
    }
    // Rust and street grime rising from the foot, rust runs down from rivets.
    const g = c.createLinearGradient(0, h - 120, 0, h);
    g.addColorStop(0, 'rgba(110,60,30,0)');
    g.addColorStop(1, 'rgba(110,60,30,0.7)');
    c.fillStyle = g;
    c.fillRect(0, h - 120, w, 120);
    for (let i = 0; i < 50; i++) {
      c.fillStyle = `rgba(140,70,32,${0.15 + r() * 0.3})`;
      c.fillRect(r() * w, top + r() * (h - top), 2, 8 + r() * 30);
    }
    grain(c, w, h, r, 10, 14, 6);
  }, { repeat: false });

  // Warung counter and drink crates, one atlas. Top half: the counter front, a
  // glass display of snack packs over painted planks with a mi-instan poster
  // and a price board. Bottom half: the side of a plastic bottle crate.
  const warung = make(512, 512, 59, (c, w, h, r) => {
    const H = h / 2;
    // Glass case: packs stacked behind glass, a shine across.
    c.fillStyle = '#2b3236';
    c.fillRect(0, 0, w, H * 0.42);
    for (let row = 0; row < 3; row++) {
      for (let x = 6; x < w - 20;) {
        const [name, bg, fg] = PACKS[Math.floor(r() * PACKS.length)];
        if (name === 'Rinsu') continue;
        const pw = 22 + r() * 18, ph = 26;
        const y = 8 + row * 34;
        c.fillStyle = bg;
        c.fillRect(x, y, pw, ph);
        c.fillStyle = fg;
        c.fillRect(x + 3, y + 10, pw - 6, 5);
        x += pw + 3;
      }
    }
    c.fillStyle = 'rgba(255,255,255,0.18)';
    c.beginPath();
    c.moveTo(40, 0); c.lineTo(110, 0); c.lineTo(60, H * 0.42); c.lineTo(-10, H * 0.42);
    c.fill();
    c.fillStyle = '#c9ccce';
    c.fillRect(0, H * 0.42, w, 6);
    // Painted plank front.
    for (let y = H * 0.42 + 6; y < H; y += 22) {
      c.fillStyle = r() < 0.5 ? '#3d6f9a' : '#376690';
      c.fillRect(0, y, w, 21);
      c.fillStyle = 'rgba(0,0,0,0.25)';
      c.fillRect(0, y + 21, w, 1);
    }
    // Poster: steaming bowl of instant noodles.
    const px = 24, py = H * 0.48;
    c.fillStyle = '#e8262a';
    c.fillRect(px, py, 150, 96);
    c.fillStyle = '#ffe000';
    c.font = '900 26px Arial, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('Indomia', px + 75, py + 20);
    c.fillStyle = '#f4f0e4';
    c.beginPath(); c.ellipse(px + 75, py + 66, 46, 18, 0, 0, Math.PI); c.fill();
    c.fillStyle = '#f1c35a';
    c.beginPath(); c.ellipse(px + 75, py + 66, 42, 8, 0, 0, Math.PI * 2); c.fill();
    // Price board in chalk.
    const bx = w - 190, by = H * 0.47;
    c.fillStyle = '#1f2a22';
    c.fillRect(bx, by, 166, 104);
    c.strokeStyle = '#8a5a32';
    c.lineWidth = 5;
    c.strokeRect(bx, by, 166, 104);
    c.fillStyle = '#efeee4';
    c.font = '600 14px Arial, sans-serif';
    c.textAlign = 'left';
    ['Indomia      3.500', 'Teh Botul    5.000', 'Aque         4.000', 'Kopi         5.000'].forEach((t, i) => c.fillText(t, bx + 12, by + 20 + i * 22));
    // Wear on the planks.
    for (let i = 0; i < 40; i++) {
      c.fillStyle = `rgba(220,215,200,${0.3 + r() * 0.4})`;
      c.fillRect(r() * w, H * 0.45 + r() * H * 0.55, 2 + r() * 6, 1 + r() * 3);
    }
    // Crate side: red plastic, a grid of slots, moulded handle, scuffs.
    c.fillStyle = '#c7262a';
    c.fillRect(0, H, w, H);
    c.fillStyle = '#8e1518';
    for (let x = 16; x < w - 16; x += 40) for (let y = H + 40; y < h - 20; y += 38) c.fillRect(x, y, 28, 26);
    c.fillStyle = '#7a1214';
    c.fillRect(w / 2 - 60, H + 10, 120, 22);
    c.fillStyle = '#f2f2f2';
    c.font = '900 20px Arial, sans-serif';
    c.textAlign = 'center';
    c.fillText('Teh Botul', w / 2, H + 22);
    for (let i = 0; i < 60; i++) {
      c.fillStyle = `rgba(255,255,255,${0.08 + r() * 0.15})`;
      c.fillRect(r() * w, H + r() * H, 1 + r() * 8, 1);
    }
    grain(c, w, h, r, 8, 10, 6);
  }, { repeat: false });

  return { asphalt, grime, paving, setts, grass, plaster, tiles, metal, leaves, frond, signs, decals, shelves, fronts, plates, blob, glow, bark, palmBark, stem, concrete, galv, door, gate, shutter, booth, warung, places, patterns, sale, tombs, roads, track, cast, services };
}
export type TextureSet = ReturnType<typeof createTextures>;

/** One-off painted label (store fascia, stencils, banners). */
export function labelTexture(w: number, h: number, paint: (c: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  return make(w, h, 1, (c) => paint(c, w, h), { repeat: false });
}

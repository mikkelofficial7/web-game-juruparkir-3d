// Lettering and panels of the filling station and the hospitals, on one sheet
// with the name boards of the other public places (SignArt).
// Colours and layout follow the owner's reference pictures; the fuel company,
// its grades and its emblem are our own altered versions (see Brands.ts).

import { packSigns, paintSigns, type SignKey } from './SignArt';

type Ctx = CanvasRenderingContext2D;
export const PLACE_SHEET = [2048, 2048] as const;
export const SIGNS = packSigns(1028, PLACE_SHEET[0]);
/** x, y, width, height in pixels from the top left. */
export const PLACE = {
  canopy: [0, 0, 2048, 158], header: [0, 164, 640, 92], pump: [0, 262, 400, 430], grades: [410, 262, 180, 560], safety: [600, 262, 90, 290],
  advert: [700, 262, 270, 470], bin: [600, 560, 90, 110],
  rsudBoard: [980, 164, 620, 250], rsud: [980, 420, 420, 90], igd: [1410, 420, 280, 90], igdLong: [980, 520, 700, 100], monument: [980, 630, 700, 130],
  rs: [980, 770, 900, 140], totemPrivate: [1700, 164, 215, 590], totemPublic: [0, 698, 190, 324],
  masuk: [200, 700, 110, 124], keluar: [320, 700, 110, 124], parkir: [200, 834, 110, 130], ambulance: [440, 850, 300, 60],
  // The roadside pump (MiniStation).
  miniMeter: [980, 914, 330, 110], miniName: [1314, 914, 300, 84], miniPom: [1618, 914, 132, 84], miniEceran: [1754, 914, 292, 62], miniBoard: [745, 742, 225, 280],
} as const satisfies Record<string, readonly [number, number, number, number]>;
type OwnKey = keyof typeof PLACE;
export type PlaceKey = OwnKey | SignKey;

/** Corners for `MeshBatch.quad`: bottom left, bottom right, top right, top left. */
export function placeUV(key: PlaceKey): number[] {
  const [x, y, w, h] = key in PLACE ? PLACE[key as OwnKey] : SIGNS[key as SignKey], [W, H] = PLACE_SHEET;
  const u0 = (x + 1) / W, u1 = (x + w - 1) / W, v0 = 1 - (y + h - 1) / H, v1 = 1 - (y + 1) / H;
  return [u0, v0, u1, v0, u1, v1, u0, v1];
}

const RED = '#e31b23', BLUE = '#1f55a5', LIME = '#7ab51d', GREEN = '#0c8f4f', NAVY = '#174a9c', CHAR = '#2c2f33';
const SANS = 'Arial, "Helvetica Neue", sans-serif';

const say = (c: Ctx, s: string, x: number, y: number, size: number, ink: string, align: CanvasTextAlign = 'center', max = 9999, font = `900 {}px ${SANS}`) => {
  c.fillStyle = ink;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.font = font.replace('{}', String(size));
  c.fillText(s, x, y, max);
};
const fill = (c: Ctx, ink: string, x: number, y: number, w: number, h: number) => { c.fillStyle = ink; c.fillRect(x, y, w, h); };
const shape = (c: Ctx, ink: string, pts: Array<[number, number]>) => {
  c.fillStyle = ink;
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.fill();
};
/** Our own emblem: three slanted blades stepping up to the right. `r` is half its height. */
const blades = (c: Ctx, x: number, y: number, r: number) => {
  const blade = (ink: string, u: number, v: number, w: number, h: number) => {
    const s = h * 0.4;
    shape(c, ink, [[x + (u + s) * r, y + (v - h / 2) * r], [x + (u + w + s) * r, y + (v - h / 2) * r], [x + (u + w) * r, y + (v + h / 2) * r], [x + u * r, y + (v + h / 2) * r]]);
  };
  blade(BLUE, -1.45, 0.5, 0.75, 1.0);
  blade(LIME, -0.5, 0.12, 0.75, 1.0);
  blade(RED, 0.45, -0.4, 0.75, 1.2);
};
const cross = (c: Ctx, x: number, y: number, r: number, ink: string, k = 0.34) => {
  fill(c, ink, x - r * k, y - r, r * 2 * k, r * 2);
  fill(c, ink, x - r, y - r * k, r * 2, r * 2 * k);
};
const arrow = (c: Ctx, x: number, y: number, r: number, ink: string) => {
  c.strokeStyle = ink;
  c.lineWidth = r * 0.36;
  c.lineCap = 'butt';
  c.lineJoin = 'miter';
  c.beginPath();
  c.moveTo(x - r, y); c.lineTo(x + r * 0.8, y);
  c.moveTo(x + r * 0.1, y - r * 0.8); c.lineTo(x + r * 0.9, y); c.lineTo(x + r * 0.1, y + r * 0.8);
  c.stroke();
};
const ban = (c: Ctx, x: number, y: number, r: number) => {
  c.strokeStyle = '#d8121c';
  c.lineWidth = r * 0.2;
  c.beginPath(); c.arc(x, y, r * 0.86, 0, Math.PI * 2);
  c.moveTo(x - r * 0.6, y - r * 0.6); c.lineTo(x + r * 0.6, y + r * 0.6);
  c.stroke();
};

const DRAW: Record<OwnKey, (c: Ctx, w: number, h: number) => void> = {
  canopy: (c, w, h) => {
    fill(c, RED, 0, 0, w, h);
    shape(c, '#ffffff', [[w * 0.3, 0], [w * 0.515, 0], [w * 0.5, h], [w * 0.3, h]]);
    blades(c, w * 0.415, h * 0.5, h * 0.4);
    say(c, 'PERTAMANA', w * 0.535, h * 0.54, h * 0.62, '#ffffff', 'left', w * 0.36);
  },
  header: (c, w, h) => {
    fill(c, '#f7f8f8', 0, 0, w, h);
    blades(c, w * 0.25, h * 0.5, h * 0.33);
    say(c, 'PERTAMANA', w * 0.38, h * 0.55, h * 0.5, '#17191c', 'left', w * 0.46);
  },
  pump: (c, w, h) => {
    fill(c, '#eceeef', 0, 0, w, h);
    fill(c, '#1b1d20', 14, 10, w - 28, h * 0.27);
    fill(c, '#2b3035', w * 0.22, 20, w * 0.56, h * 0.27 - 20);
    ['100000', '10.00', '10000'].forEach((s, i) => say(c, s, w * 0.67, 42 + i * 32, 30, '#dfeee6', 'right', 200, '700 {}px "Courier New", monospace'));
    fill(c, '#24272b', 14, h * 0.31, w - 28, h * 0.145);
    for (const x of [0.1, 0.19, 0.72, 0.81]) for (const y of [0.335, 0.39]) fill(c, '#59606a', w * x, h * y, w * 0.075, h * 0.035);
    fill(c, '#f3f1ea', w * 0.36, h * 0.325, w * 0.28, h * 0.115);
    c.fillStyle = '#f2b705'; c.beginPath(); c.arc(w / 2, h * 0.383, 21, 0, 7); c.fill();
    c.fillStyle = '#d8201f'; c.beginPath(); c.arc(w / 2, h * 0.383, 14, 0, 7); c.fill();
    [BLUE, '#d5121e', '#2f9a36'].forEach((ink, i) => {
      const x = w * (0.07 + i * 0.31), bw = w * 0.24, y = h * 0.5, bh = h * 0.47;
      c.fillStyle = ink; c.beginPath(); c.roundRect(x, y, bw, bh, 10); c.fill();
      c.fillStyle = '#121315'; c.beginPath(); c.roundRect(x + 8, y + 10, bw * 0.62, bh - 20, 8); c.fill();
    });
  },
  grades: (c, w, h) => {
    fill(c, '#fbfbfb', 0, 0, w, h);
    c.fillStyle = RED;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0); c.lineTo(w, h * 0.13); c.quadraticCurveTo(w * 0.2, h * 0.14, 0, h * 0.29); c.fill();
    blades(c, w * 0.5, h * 0.31, 40);
    const rows: Array<[string, string, string?]> = [[NAVY, 'Pertamex'], ['#d5121e', 'Pertamex', 'Turbo'], ['#5fae22', 'Pertalait'], [CHAR, 'Pertamana', 'Dexa']];
    let y = h * 0.44;
    for (const [ink, a, b] of rows) {
      const rh = h * (b ? 0.155 : 0.125);
      fill(c, ink, 0, y, w, rh);
      say(c, a, 16, y + rh * (b ? 0.32 : 0.52), 30, '#ffffff', 'left', w - 28, `700 {}px ${SANS}`);
      if (b) say(c, b, 16, y + rh * 0.7, 30, '#ffffff', 'left', w - 28, `700 {}px ${SANS}`);
      y += rh;
    }
    fill(c, CHAR, 0, y, w, h - y);
  },
  safety: (c, w, h) => {
    fill(c, '#ffffff', 0, 0, w, h);
    fill(c, '#17191c', 22, 50, 40, 8); ban(c, w / 2, 50, 36); // no smoking
    fill(c, '#17191c', 36, 126, 18, 38); ban(c, w / 2, 145, 36); // no phones
    shape(c, '#17191c', [[w / 2, 200], [82, 276], [8, 276]]);
    shape(c, '#f7c60a', [[w / 2, 212], [74, 271], [16, 271]]);
    say(c, '!', w / 2, 251, 44, '#17191c');
  },
  advert: (c, w, h) => {
    fill(c, '#f6f8fa', 0, 0, w, h);
    ['Energi', 'untuk', 'Melaju', 'Lebih Jauh'].forEach((s, i) => say(c, s, 24, 54 + i * 44, 40, NAVY, 'left', w - 40));
    const g = c.createLinearGradient(0, h * 0.55, 0, h);
    g.addColorStop(0, '#cfe0f3'); g.addColorStop(1, '#7ea6d6');
    c.fillStyle = g;
    c.beginPath(); c.moveTo(0, h * 0.74); c.quadraticCurveTo(w * 0.5, h * 0.68, w, h * 0.47); c.lineTo(w, h); c.lineTo(0, h); c.fill();
    c.fillStyle = '#5b86bd';
    [[0.08, 0.86, 0.14], [0.24, 0.9, 0.12], [0.4, 0.78, 0.09], [0.52, 0.88, 0.13], [0.7, 0.75, 0.15], [0.87, 0.84, 0.13]].forEach(([x, y, k]) => c.fillRect(w * x, h * y, w * k, h));
    shape(c, '#5b86bd', [[w * 0.4, h * 0.78], [w * 0.445, h * 0.66], [w * 0.49, h * 0.78]]);
    c.lineWidth = 20; c.strokeStyle = '#ffffff';
    const sweep = (d: number) => { c.beginPath(); c.moveTo(-10, h * 0.735 + d); c.quadraticCurveTo(w * 0.5, h * 0.68 + d, w + 10, h * 0.46 + d); c.stroke(); };
    sweep(6);
    c.lineWidth = 17; c.strokeStyle = RED; sweep(-8);
    c.lineWidth = 6; c.strokeStyle = BLUE; sweep(10);
  },
  bin: (c, w, h) => {
    fill(c, '#d5161e', 0, 0, w, h);
    fill(c, '#ffffff', w * 0.24, h * 0.24, w * 0.52, h * 0.08); fill(c, '#ffffff', w * 0.42, h * 0.17, w * 0.16, h * 0.08);
    shape(c, '#ffffff', [[w * 0.28, h * 0.36], [w * 0.72, h * 0.36], [w * 0.67, h * 0.84], [w * 0.33, h * 0.84]]);
    for (const x of [0.4, 0.49, 0.58]) fill(c, '#d5161e', w * x, h * 0.42, 3.5, h * 0.34);
  },
  rsudBoard: (c, w, h) => {
    fill(c, '#f8f9f8', 0, 0, w, h);
    cross(c, w / 2, h * 0.24, h * 0.19, GREEN);
    say(c, 'RUMAH SAKIT UMUM', w / 2, h * 0.6, 58, GREEN, 'center', w * 0.94);
    say(c, 'DAERAH', w / 2, h * 0.84, 58, GREEN);
  },
  rsud: (c, w, h) => { fill(c, GREEN, 0, 0, w, h); say(c, 'RSUD', w / 2, h * 0.54, h * 0.86, '#ffffff'); },
  igd: (c, w, h) => { fill(c, '#d3161d', 0, 0, w, h); c.strokeStyle = '#a80f15'; c.lineWidth = 5; c.strokeRect(3, 3, w - 6, h - 6); say(c, 'IGD', w / 2, h * 0.55, h * 0.76, '#ffffff'); },
  igdLong: (c, w, h) => {
    fill(c, '#dc1a21', 0, 0, w, h);
    say(c, 'INSTALASI GAWAT DARURAT', w / 2, h * 0.31, 43, '#ffffff', 'center', w * 0.94);
    say(c, '(IGD)', w / 2, h * 0.74, 43, '#ffffff');
  },
  monument: (c, w, h) => {
    fill(c, '#33363a', 0, 0, w, h);
    cross(c, h * 0.62, h / 2, h * 0.41, '#ffffff', 0.42); cross(c, h * 0.62, h / 2, h * 0.34, '#12a354', 0.36);
    say(c, 'RUMAH SAKIT UMUM', w * 0.58, h * 0.31, 50, '#ffffff', 'center', w * 0.74);
    say(c, 'DAERAH', w * 0.58, h * 0.73, 50, '#ffffff');
  },
  rs: (c, w, h) => { fill(c, '#f1eee7', 0, 0, w, h); cross(c, h * 0.56, h / 2, h * 0.44, '#177a45'); say(c, 'RUMAH SAKIT', w * 0.585, h * 0.55, h * 0.84, '#177a45', 'center', w * 0.78); },
  totemPrivate: (c, w, h) => {
    fill(c, '#f5f6f6', 0, 0, w, h);
    cross(c, w / 2, h * 0.14, w * 0.25, '#177a45');
    const rh = h * 0.121;
    ['IGD', 'Poliklinik', 'Radiologi', 'Laboratorium', 'Farmasi', 'Parkir'].forEach((s, i) => {
      const y = h * 0.274 + i * rh;
      fill(c, i ? NAVY : '#d8181f', 0, y, w, rh - 2);
      say(c, s, 13, y + rh / 2, i ? 27 : 40, '#ffffff', 'left', w * 0.66, `700 {}px ${SANS}`);
      arrow(c, w * 0.86, y + rh / 2, 14, '#ffffff');
    });
  },
  totemPublic: (c, w, h) => {
    fill(c, '#f5f6f6', 0, 0, w, h);
    cross(c, w / 2, h * 0.115, h * 0.085, GREEN);
    const rh = h * 0.155;
    ['IGD', 'Poliklinik', 'Rawat Inap', 'Parkir', 'Farmasi'].forEach((s, i) => {
      const y = h * 0.225 + i * rh;
      fill(c, i ? GREEN : '#dc1a21', 0, y, w, rh - 2);
      say(c, s, 14, y + rh / 2, i ? 25 : 31, '#ffffff', 'left', w * 0.66, `700 {}px ${SANS}`);
      arrow(c, w * 0.86, y + rh / 2, 11, '#ffffff');
    });
  },
  miniMeter: (c, w, h) => {
    fill(c, '#c9201f', 0, 0, w, h);
    fill(c, '#55585a', 24, 4, w - 48, 58);
    fill(c, '#eceae4', 27, 7, w - 54, 52);
    for (const y of [20, 45]) {
      for (const x of [68, 210]) {
        fill(c, '#2a2322', x, y - 10, 52, 20);
        say(c, '88', x + 13, y + 1, 17, '#4a3432', 'center', 24, '700 {}px "Courier New", monospace');
        say(c, '000', x + 37, y + 1, 17, '#ff4a35', 'center', 27, '700 {}px "Courier New", monospace');
      }
      say(c, 'LITER', w / 2, y + 1, 13, '#333333', 'center', 60, `700 {}px ${SANS}`);
      say(c, y < 30 ? 'MEK' : 'MRK', 47, y + 1, 9, '#333333', 'center', 34, `700 {}px ${SANS}`);
      say(c, 'MAK', w - 47, y + 1, 9, '#333333', 'center', 34, `700 {}px ${SANS}`);
    }
    fill(c, '#5fae22', 30, 70, 94, 34);
    say(c, 'PERTALAIT', 77, 88, 17, '#ffffff', 'center', 84);
    fill(c, '#174a9c', w - 124, 70, 94, 34);
    say(c, 'PERTAMEX', w - 77, 88, 17, '#ffffff', 'center', 84);
    fill(c, '#6d7072', w / 2 - 23, 66, 46, 42);
    for (let i = 0; i < 12; i++) fill(c, i === 11 ? '#c83a30' : '#d9d9d4', w / 2 - 18 + (i % 3) * 13, 69 + Math.floor(i / 3) * 9.5, 10, 7);
  },
  miniName: (c, w, h) => { fill(c, '#fbf4dc', 0, 0, w, h); say(c, 'PERTAMINI', w / 2, h * 0.54, h * 0.78, '#c9201f', 'center', w * 0.8, `700 {}px "Arial Narrow", ${SANS}`); },
  miniPom: (c, w, h) => { fill(c, '#f6e6b4', 0, 0, w, h); say(c, 'POM MINI', w / 2, h * 0.54, h * 0.62, '#c9201f', 'center', w * 0.9, `700 {}px "Arial Narrow", ${SANS}`); },
  miniEceran: (c, w, h) => {
    fill(c, '#6d4b31', 0, 0, w, h);
    for (let i = 0; i < 9; i++) fill(c, i % 2 ? '#65452c' : '#775337', 0, i * 7 + 2, w, 2);
    say(c, 'BENSIN ECERAN', w / 2, h * 0.54, h * 0.8, '#dedbd2', 'center', w * 0.92, `700 {}px "Arial Narrow", ${SANS}`);
  },
  miniBoard: (c, w, h) => {
    fill(c, '#2f3335', 0, 0, w, h);
    for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(255,255,255,${0.012 + (i % 4) * 0.006})`; c.fillRect((i * 53) % w, (i * 37) % h, 60, 14); }
    const chalk = `700 {}px "Arial Narrow", ${SANS}`;
    say(c, 'BENSIN', w / 2, h * 0.2, 58, '#e6e4dd', 'center', w * 0.76, chalk);
    say(c, 'ECERAN', w / 2, h * 0.43, 58, '#e6e4dd', 'center', w * 0.8, chalk);
    fill(c, '#d8d6cf', w * 0.42, h * 0.595, w * 0.16, 5);
    say(c, 'PERTAMINI', w / 2, h * 0.78, 42, '#e6e4dd', 'center', w * 0.82, chalk);
  },
  masuk: (c, w, h) => { fill(c, '#1766bd', 0, 0, w, h); arrow(c, w / 2, h * 0.38, 32, '#ffffff'); say(c, 'MASUK', w / 2, h * 0.8, 26, '#ffffff'); },
  keluar: (c, w, h) => { fill(c, '#d3161d', 0, 0, w, h); arrow(c, w / 2, h * 0.38, 32, '#ffffff'); say(c, 'KELUAR', w / 2, h * 0.8, 24, '#ffffff'); },
  parkir: (c, w, h) => { fill(c, '#1766bd', 0, 0, w, h); say(c, 'P', w / 2, h * 0.54, 116, '#ffffff'); },
  ambulance: (c, w, h) => { fill(c, '#f4f5f5', 0, 0, w, h); say(c, 'AMBULANS', w / 2, h * 0.55, 52, '#d3161d', 'center', w * 0.94); },
};

export function paintPlaces(c: Ctx): void {
  c.fillStyle = '#eef0f0';
  c.fillRect(0, 0, ...PLACE_SHEET);
  for (const key of Object.keys(PLACE) as OwnKey[]) {
    const [x, y, w, h] = PLACE[key];
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    c.translate(x, y);
    DRAW[key](c, w, h);
    c.restore();
  }
  paintSigns(c, SIGNS);
}

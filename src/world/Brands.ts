// Look-alike brands: the colours and layout people know from Indonesian
// streets, every name altered. Real names are only matched against the map
// data so the altered sign can stand where the real shop does.

import { VEHICLE_DEFS } from '../game/Fleet';
import type { Holiday } from '../geo/HolidayClient';
import type { FrontKind } from './ShopArt';

type Ctx = CanvasRenderingContext2D;

export interface Brand {
  id: string;
  match: RegExp; // real name in the map data; never displayed
  wall: number; // storefront colour
  front?: FrontKind; // the room behind the glass; without one (banks, fuel), a plain counter hall
  paint: (c: Ctx, w: number, h: number) => void;
}

const SANS = 'Arial, "Helvetica Neue", sans-serif';
const ROUND = '"Arial Rounded MT Bold", "Trebuchet MS", Arial, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';

const bg = (c: Ctx, w: number, h: number, color: string) => {
  c.fillStyle = color;
  c.fillRect(0, 0, w, h);
};
/** Horizontal band; positions are fractions of the height. */
const band = (c: Ctx, w: number, h: number, y0: number, y1: number, color: string) => {
  c.fillStyle = color;
  c.fillRect(0, h * y0, w, h * (y1 - y0) + 0.5);
};
const text = (c: Ctx, s: string, x: number, y: number, size: number, color: string, font = `900 {}px ${SANS}`, max = 9999) => {
  c.fillStyle = color;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = font.replace('{}', String(Math.round(size)));
  c.fillText(s, x, y, max);
};
const disc = (c: Ctx, x: number, y: number, r: number, color: string) => {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
};
const IT = `italic 900 {}px ${SANS}`;
const RD = `900 {}px ${ROUND}`;
const SF = `700 {}px ${SERIF}`;

/** Fascia of the player's own shop; also used for the small sign. */
export function paintIndomerat(c: Ctx, w: number, h: number): void {
  bg(c, w, h, '#ffffff');
  band(c, w, h, 0, 0.17, '#0055a5');
  band(c, w, h, 0.76, 0.84, '#ffd400');
  band(c, w, h, 0.84, 0.92, '#e2231a');
  band(c, w, h, 0.92, 1, '#0055a5');
  text(c, 'Indomerat', w / 2, h * 0.475, h * 0.6, '#0055a5', IT, w * 0.8);
}

const flat = (back: string, fore: string, label: string, font = `900 {}px ${SANS}`, k = 0.6) => (c: Ctx, w: number, h: number) => {
  bg(c, w, h, back);
  text(c, label, w / 2, h * 0.53, h * k, fore, font, w * 0.9);
};
/** Round badge on the left, name beside it. */
const badgePlate = (back: string, fore: string, label: string, disk: string, icon: string, iconColor: string, font = `900 {}px ${SANS}`, k = 0.52) => (c: Ctx, w: number, h: number) => {
  bg(c, w, h, back);
  c.font = font.replace('{}', String(Math.round(h * k)));
  const tw = Math.min(c.measureText(label).width, w * 0.74);
  const x = (w - tw - h * 0.95) / 2;
  disc(c, x + h * 0.4, h / 2, h * 0.37, disk);
  text(c, icon, x + h * 0.4, h * 0.53, h * 0.4, iconColor, `900 {}px ${SANS}`, h * 0.62);
  text(c, label, x + h * 0.95 + tw / 2, h * 0.53, h * k, fore, font, w * 0.74);
};

export const BRANDS: Brand[] = [
  { id: 'indomerat', match: /indomaret/i, front: 'mart', wall: 0xf4f5f5, paint: paintIndomerat },
  {
    id: 'alfamerat', match: /alfamart/i, front: 'mart', wall: 0xf4f2ee, paint: (c, w, h) => {
      bg(c, w, h, '#e31b23');
      band(c, w, h, 0.84, 0.92, '#ffd200');
      band(c, w, h, 0.92, 1, '#0a4ea2');
      c.fillStyle = '#ffffff';
      c.fillRect(w * 0.2, h * 0.1, w * 0.6, h * 0.66);
      text(c, 'Alfamerat', w / 2, h * 0.45, h * 0.54, '#e31b23', RD, w * 0.56);
    },
  },
  {
    id: 'alfamedi', match: /alfamidi/i, front: 'mart', wall: 0xf4f2ee, paint: (c, w, h) => {
      bg(c, w, h, '#ffffff');
      band(c, w, h, 0, 0.14, '#e31b23');
      band(c, w, h, 0.84, 1, '#0a4ea2');
      band(c, w, h, 0.77, 0.84, '#ffd200');
      text(c, 'Alfamedi', w / 2, h * 0.47, h * 0.58, '#e31b23', RD, w * 0.8);
    },
  },
  {
    id: 'familimerat', match: /family\s?mart/i, front: 'mart', wall: 0xf3f5f5, paint: (c, w, h) => {
      bg(c, w, h, '#ffffff');
      band(c, w, h, 0, 0.27, '#00a040');
      band(c, w, h, 0.73, 1, '#0085ca');
      text(c, 'FamiliMerat', w / 2, h * 0.51, h * 0.44, '#0072bc', `900 {}px ${SANS}`, w * 0.8);
    },
  },
  { id: 'kenanga', match: /kopi kenangan/i, front: 'coffee', wall: 0xefeae2, paint: badgePlate('#ffffff', '#1b1b1b', 'kopi kenanga', '#c8202f', '♥', '#ffffff', RD, 0.5) },
  { id: 'sterbaks', match: /starbucks/i, front: 'coffee', wall: 0x3f4a44, paint: badgePlate('#1e3932', '#ffffff', 'STERBAKS KOPI', '#00704a', '★', '#ffffff', `800 {}px ${SANS}`, 0.42) },
  {
    id: 'kfg', match: /^kfc/i, front: 'resto', wall: 0xf1ece6, paint: (c, w, h) => {
      bg(c, w, h, '#e4002b');
      c.fillStyle = '#ffffff';
      for (const x of [0.03, 0.09, 0.15, 0.82, 0.88, 0.94]) c.fillRect(w * x, 0, w * 0.03, h);
      text(c, 'KFG', w / 2, h * 0.54, h * 0.82, '#ffffff', IT);
    },
  },
  { id: 'mekdonal', match: /mcdonald/i, front: 'resto', wall: 0x5b4a3e, paint: flat('#da291c', '#ffc72c', "MekDonal", RD, 0.62) },
  { id: 'pizzahat', match: /pizza hut/i, front: 'resto', wall: 0xf1ece4, paint: flat('#d5111f', '#ffffff', 'Pizza Hat', `italic 700 {}px ${SERIF}`, 0.68) },
  { id: 'hokbon', match: /hoka hoka|hokben/i, front: 'resto', wall: 0xf6efe0, paint: flat('#ffd400', '#d71920', 'HokBon', RD, 0.68) },
  { id: 'wna', match: /^a\s?&?\s?w\b/i, front: 'resto', wall: 0xf0e6d8, paint: flat('#5a2d18', '#ff8200', 'W&A', `italic 900 {}px ${SERIF}`, 0.78) },
  { id: 'bce', match: /\bbca\b/i, wall: 0xf2f4f6, paint: badgePlate('#0060af', '#ffffff', 'BCE', '#ffffff', '✿', '#0060af', `900 {}px ${SANS}`, 0.72) },
  {
    id: 'mandari', match: /bank mandiri/i, wall: 0xe9edf1, paint: (c, w, h) => {
      bg(c, w, h, '#003d79');
      c.strokeStyle = '#ffb700';
      c.lineWidth = h * 0.08;
      c.beginPath();
      c.moveTo(w * 0.54, h * 0.2);
      c.bezierCurveTo(w * 0.6, h * 0.02, w * 0.66, h * 0.34, w * 0.76, h * 0.12);
      c.stroke();
      text(c, 'mandari', w / 2, h * 0.6, h * 0.6, '#ffffff', RD);
    },
  },
  { id: 'bry', match: /\bbri\b/i, wall: 0xeef2f6, paint: badgePlate('#00529c', '#ffffff', 'BANK BRY', '#ffffff', 'BRY', '#00529c') },
  { id: 'ocbd', match: /ocbc/i, wall: 0xf2f2f2, paint: badgePlate('#ffffff', '#e1251b', 'OCBD', '#e1251b', '≋', '#ffffff', `900 {}px ${SANS}`, 0.62) },
  {
    id: 'kimia', match: /kimia farma/i, front: 'store', wall: 0xf4f5f7, paint: (c, w, h) => {
      bg(c, w, h, '#ffffff');
      band(c, w, h, 0.86, 1, '#f58220');
      disc(c, w * 0.17, h * 0.45, h * 0.25, '#f58220');
      text(c, 'Kimia Parma', w * 0.57, h * 0.46, h * 0.54, '#17479e', IT, w * 0.68);
    },
  },
  { id: 'guardiun', match: /guardian/i, front: 'store', wall: 0xf5f3f0, paint: flat('#f37021', '#ffffff', 'guardiun', RD, 0.66) },
  { id: 'watsens', match: /watsons/i, front: 'store', wall: 0xf1f5f5, paint: flat('#00a19b', '#ffffff', 'watsens', `italic 900 {}px ${ROUND}`, 0.66) },
  { id: 'k25', match: /k-?24/i, front: 'store', wall: 0xf3f6ee, paint: badgePlate('#0b8a3e', '#ffffff', 'APOTEK K-25', '#ffe600', '25', '#0b8a3e') },
  {
    id: 'jna', match: /\bjne\b/i, front: 'store', wall: 0xf1f2f5, paint: (c, w, h) => {
      bg(c, w, h, '#ffffff');
      band(c, w, h, 0.84, 1, '#e31e24');
      text(c, 'JNA', w * 0.34, h * 0.46, h * 0.76, '#1c3f94', IT);
      text(c, 'EXPRESS', w * 0.66, h * 0.48, h * 0.4, '#e31e24', IT);
    },
  },
  { id: 'jnd', match: /j&t|jnt/i, front: 'store', wall: 0xf3f0ef, paint: flat('#e1001a', '#ffffff', 'J&D EXPRESS', IT, 0.6) },
  {
    id: 'pertamana', match: /pertamina/i, wall: 0xf4f5f6, paint: (c, w, h) => {
      bg(c, w, h, '#ffffff');
      c.fillStyle = '#ed1b2f';
      c.fillRect(w * 0.07, h * 0.24, h * 0.24, h * 0.52);
      c.fillStyle = '#acc42a';
      c.fillRect(w * 0.07 + h * 0.28, h * 0.24, h * 0.24, h * 0.24);
      c.fillStyle = '#006cb8';
      c.fillRect(w * 0.07 + h * 0.28, h * 0.52, h * 0.24, h * 0.24);
      text(c, 'PERTAMANA', w * 0.58, h * 0.52, h * 0.5, '#2b2e33', `900 {}px ${SANS}`, w * 0.72);
      band(c, w, h, 0.92, 1, '#ed1b2f');
    },
  },
  { id: 'hollond', match: /holland bakery/i, front: 'coffee', wall: 0xf6e9d6, paint: badgePlate('#f47b20', '#ffffff', 'Hollond Bakery', '#ffffff', '✤', '#d71920', SF, 0.52) },
  { id: 'tuko', match: /tuku/i, front: 'coffee', wall: 0xe9dfcf, paint: flat('#efe6d6', '#3a2a20', 'TOKO KOPI TUKO', `800 {}px ${SANS}`, 0.5) },
  { id: 'tomoru', match: /tomoro/i, front: 'coffee', wall: 0xf3efe9, paint: badgePlate('#ff5a00', '#ffffff', 'TOMORU COFFEE', '#ffffff', 'T', '#ff5a00', `800 {}px ${SANS}`, 0.42) },
  { id: 'fora', match: /^fore\b/i, front: 'coffee', wall: 0xf1f1ec, paint: flat('#006041', '#ffffff', 'fora coffee', RD, 0.58) },
  { id: 'melawei', match: /melawai/i, front: 'store', wall: 0xf1f3f6, paint: flat('#ffffff', '#0b3f8f', 'OPTIK MELAWEI', `800 {}px ${SANS}`, 0.5) },
  { id: 'mixui', match: /mixue/i, front: 'coffee', wall: 0xf7f2f0, paint: badgePlate('#e60020', '#ffffff', 'MIXUI', '#ffffff', '☃', '#e60020', RD, 0.68) },
];

export function brandFor(name: string): number {
  return name ? BRANDS.findIndex((b) => b.match.test(name)) : -1;
}

// --- Small lettering on vehicles, props and jackets ----------------------

const plain = (s: string, color: string, font = `900 {}px ${SANS}`, k = 0.66) => (c: Ctx, w: number, h: number) => text(c, s, w / 2, h * 0.53, h * k, color, font, w * 0.94);

const brandPaint = (id: string) => (c: Ctx, w: number, h: number) => BRANDS.find((b) => b.id === id)!.paint(c, w, h);

/** Truck tail painting: a sunset scene with a slogan across it. */
const tailArt = (slogan: string, sky: [string, string], land: 'gunung' | 'sawah') => (c: Ctx, w: number, h: number) => {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, sky[0]);
  g.addColorStop(1, sky[1]);
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  disc(c, w * 0.5, h * 0.5, h * 0.24, '#ffe9a0');
  const hill = (x: number, r: number, top: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(w * (x - r), h);
    c.quadraticCurveTo(w * (x - r * 0.3), h * (top + 0.1), w * x, h * top);
    c.quadraticCurveTo(w * (x + r * 0.3), h * (top + 0.1), w * (x + r), h);
    c.fill();
  };
  hill(0.26, 0.3, 0.2, '#2b3f73');
  hill(0.76, 0.32, 0.26, '#34508a');
  if (land === 'gunung') hill(0.5, 0.34, 0.62, '#1f5a43');
  else for (let i = 0; i < 5; i++) band(c, w, h, 0.66 + i * 0.07, 0.73 + i * 0.07, i % 2 ? '#2f7a3c' : '#4d9a45');
  c.lineJoin = 'round';
  c.strokeStyle = '#16181c';
  c.lineWidth = h * 0.1;
  c.font = `italic 900 ${Math.round(h * 0.4)}px ${SERIF}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.strokeText(slogan, w / 2, h * 0.54, w * 0.9);
  c.fillStyle = '#fff36b';
  c.fillText(slogan, w / 2, h * 0.54, w * 0.9);
  c.strokeStyle = '#d6121f';
  c.lineWidth = h * 0.05;
  c.strokeRect(h * 0.03, h * 0.03, w - h * 0.06, h * 0.94);
};
/** For pictures laid on a square or upright patch: undo the 4:1 cell, `k` = width over height on the car. */
const square = (draw: (c: Ctx, r: number) => void, k = 1) => (c: Ctx, w: number, h: number) => {
  c.save();
  c.translate(w / 2, h / 2);
  c.scale(w / h / k, 1);
  draw(c, h * 0.47);
  c.restore();
};
/** The taxi firm's mark: a white bird on a rounded blue shield. */
const burdMark = (c: Ctx, r: number) => {
  const P = (x: number, y: number): [number, number] => [x * r, y * r];
  c.fillStyle = '#1450b4';
  c.beginPath();
  c.moveTo(...P(-0.1, -1));
  c.bezierCurveTo(...P(0.5, -0.95), ...P(1.02, -0.6), ...P(1, -0.1));
  c.bezierCurveTo(...P(0.95, 0.4), ...P(0.5, 0.9), ...P(0, 1));
  c.bezierCurveTo(...P(-0.6, 0.85), ...P(-1, 0.3), ...P(-1, -0.35));
  c.bezierCurveTo(...P(-0.95, -0.8), ...P(-0.6, -1), ...P(-0.1, -1));
  c.fill();
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.moveTo(...P(-0.68, -0.5));
  c.quadraticCurveTo(...P(-0.3, -0.02), ...P(0.06, -0.02));
  c.quadraticCurveTo(...P(0.1, -0.42), ...P(0.4, -0.46));
  c.lineTo(...P(0.72, -0.3));
  c.quadraticCurveTo(...P(0.52, -0.22), ...P(0.48, 0.04));
  c.quadraticCurveTo(...P(0.36, 0.52), ...P(-0.14, 0.5));
  c.lineTo(...P(-0.4, 0.66));
  c.lineTo(...P(-0.26, 0.36));
  c.quadraticCurveTo(...P(-0.66, 0.1), ...P(-0.68, -0.5));
  c.fill();
};
const withMark = (mark: (c: Ctx, r: number) => void, name: string, ink: string, r: number, size: number) => (c: Ctx, w: number, h: number) => {
  c.save();
  c.translate(h * 0.5, h / 2);
  mark(c, h * r);
  c.restore();
  text(c, name, h * 1.05 + (w - h * 1.1) / 2, h * 0.53, h * size, ink, `700 {}px ${ROUND}`, w - h * 1.12);
};
/** The city's feeder vans: a road curving through a blue disc. */
const linkoMark = (c: Ctx, r: number) => {
  disc(c, 0, 0, r, '#1560c0');
  c.strokeStyle = '#ffffff';
  c.lineCap = 'round';
  c.lineWidth = r * 0.24;
  c.beginPath();
  c.moveTo(r * 0.5, -r * 0.62);
  c.quadraticCurveTo(-r * 0.35, -r * 0.3, -r * 0.12, r * 0.9);
  c.stroke();
  c.lineWidth = r * 0.16;
  c.beginPath();
  c.moveTo(r * 0.02, -r * 0.05);
  c.quadraticCurveTo(r * 0.42, r * 0.2, r * 0.42, r * 0.75);
  c.stroke();
};
const chromeRing = (c: Ctx, rx: number, ry: number, wide: number) => {
  c.lineWidth = wide * 1.7;
  c.strokeStyle = '#4b5156';
  for (const ink of ['#4b5156', '#e4e8ea']) {
    c.strokeStyle = ink;
    c.beginPath();
    c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    c.stroke();
    c.lineWidth = wide;
  }
};
export const DECALS = {
  route: plain('BLOK M – CIPETE', '#15181c', undefined, 0.5),
  taxi: withMark(burdMark, 'Bluberd', '#173fa0', 0.48, 0.66), taxiW: withMark(burdMark, 'Bluberd', '#f2f4f6', 0.48, 0.66),
  taxiName: plain('Bluberd', '#173fa0', `700 {}px ${ROUND}`, 0.92), taxiMark: square(burdMark),
  jeklungko: withMark(linkoMark, 'Jeklungko', '#1450b4', 0.42, 0.74), jeklungkoName: plain('Jeklungko', '#1450b4', `700 {}px ${ROUND}`, 0.9),
  bajaiName: plain('BAJAI', '#f4f6f7', `900 {}px ${SANS}`, 0.95),
  // The city's shield, simplified: the monument between rice and cotton.
  kota: square((c, r) => {
    c.beginPath();
    c.moveTo(-r * 0.72, -r * 0.98);
    c.lineTo(r * 0.72, -r * 0.98);
    c.lineTo(r * 0.72, r * 0.5);
    c.lineTo(0, r * 0.98);
    c.lineTo(-r * 0.72, r * 0.5);
    c.closePath();
    c.fillStyle = '#e9f2fb';
    c.fill();
    c.lineWidth = r * 0.07;
    c.strokeStyle = '#1b63c4';
    c.stroke();
    c.fillStyle = '#1b63c4';
    c.fillRect(-r * 0.5, -r * 0.8, r, r * 0.17);
    c.beginPath();
    c.moveTo(-r * 0.05, -r * 0.42);
    c.lineTo(r * 0.05, -r * 0.42);
    c.lineTo(r * 0.11, r * 0.3);
    c.lineTo(-r * 0.11, r * 0.3);
    c.fill();
    c.fillRect(-r * 0.27, r * 0.24, r * 0.54, r * 0.11);
    disc(c, 0, -r * 0.47, r * 0.08, '#e0a514');
    c.lineWidth = r * 0.09;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(s * r * 0.42, -r * 0.45);
      c.quadraticCurveTo(s * r * 0.58, r * 0.2, s * r * 0.1, r * 0.62);
      c.stroke();
    }
  }, 0.78),
  // Chrome maker's badges, each a little off the real one.
  emToyoda: square((c, r) => {
    chromeRing(c, r * 0.9, r * 0.62, r * 0.15);
    chromeRing(c, r * 0.3, r * 0.56, r * 0.12);
    chromeRing(c, r * 0.6, r * 0.2, r * 0.12);
  }),
  emSuzuka: square((c, r) => {
    c.lineJoin = 'miter';
    for (const [ink, k] of [['#4b5156', 0.36], ['#e4e8ea', 0.24]] as const) {
      c.strokeStyle = ink;
      c.lineWidth = r * k;
      c.beginPath();
      c.moveTo(r * 0.62, -r * 0.32);
      c.lineTo(0, -r * 0.72);
      c.lineTo(-r * 0.6, -r * 0.3);
      c.lineTo(r * 0.6, r * 0.3);
      c.lineTo(0, r * 0.72);
      c.lineTo(-r * 0.62, r * 0.32);
      c.stroke();
    }
  }),
  indomerat: paintIndomerat, jnd: plain('J&D EXPRESS', '#ffffff', IT, 0.7),
  gojik: plain('gojik', '#ffffff', RD, 0.8), grob: plain('Grob', '#ffffff', RD, 0.86),
  wells: (c: Ctx, w: number, h: number) => {
    disc(c, w * 0.17, h * 0.42, h * 0.2, '#ffd23c');
    disc(c, w * 0.17 + h * 0.3, h * 0.42, h * 0.2, '#ffd23c');
    text(c, "Well's", w * 0.63, h * 0.52, h * 0.78, '#ffffff', `italic 900 {}px ${ROUND}`, w * 0.6);
  },
  aque: plain('AQUE', '#0b4fa0', IT, 0.8), pinguin: plain('PINGUIN', '#ffffff'),
  pertamana: brandPaint('pertamana'),
  polisi: plain('POLISI', '#0d2a6b', undefined, 0.78),
  polisiW: plain('POLISI', '#ffffff', undefined, 0.78),
  tni: plain('TNI AD', '#e9e4c8', undefined, 0.74),
  bakGunung: tailArt('PUTRA GUNUNG', ['#e8642c', '#f7c25a'], 'gunung'),
  bakDoa: tailArt('DOA IBU', ['#2a4fa0', '#f09a5a'], 'sawah'),
  bakRindu: tailArt('PULANG MALU, TAK PULANG RINDU', ['#7a2a78', '#f0915a'], 'gunung'),
  bakSawah: tailArt('UTAMAKAN SELAMAT', ['#1f7fa8', '#f6d27a'], 'sawah'),
} satisfies Record<string, (c: Ctx, w: number, h: number) => void>;
const cloth = (bg: string, top: string, topInk: string, line: string, ink: string) => (c: Ctx, w: number, h: number) => {
  // Printed street banner: a headline on a band, a line below, hems and creases.
  c.fillStyle = bg;
  c.fillRect(0, 0, w, h);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = topInk;
  c.font = `900 ${h * 0.42}px "Arial Narrow", Arial, sans-serif`;
  c.fillText(top, w / 2, h * 0.36, w * 0.92);
  c.fillStyle = ink;
  c.font = `700 ${h * 0.2}px Arial, sans-serif`;
  c.fillText(line, w / 2, h * 0.76, w * 0.92);
  for (let i = 0; i < 9; i++) {
    c.fillStyle = i % 2 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.08)';
    c.fillRect((i * w) / 9 + 8, 0, 10, h);
  }
  c.strokeStyle = 'rgba(0,0,0,0.3)';
  c.lineWidth = 3;
  c.strokeRect(2, 2, w - 4, h - 4);
};
/** Banners hung along the street; their cells follow the lettering in the atlas. */
export const BANNERS = ['bnLele', 'bnKontrak', 'bnSedot', 'bnDiskon', 'bnRt', 'bnKopi', 'bnNikah', 'bnServis'] as const;
Object.assign(DECALS, {
  bnLele: cloth('#f4efe2', 'PECEL LELE', '#c4161c', 'Ayam • Bebek • Tahu Tempe', '#1b7a3d'),
  bnKontrak: cloth('#ffd400', 'DIKONTRAKKAN', '#111111', 'Hubungi yang punya rumah', '#8a1010'),
  bnSedot: cloth('#1d5fae', 'SEDOT WC', '#ffffff', 'Cepat • Murah • 24 Jam', '#ffe066'),
  bnDiskon: cloth('#d6121f', 'DISKON 50%', '#ffffff', 'Khusus minggu ini', '#ffe066'),
  bnRt: cloth('#f6f6f2', 'JAGA KEBERSIHAN', '#1b7a3d', 'Pengurus RT 05 / RW 03', '#222222'),
  bnKopi: cloth('#3a2418', 'KOPI SUSU 10 RIBU', '#f6dfb4', 'Gratis ongkir satu gang', '#ffffff'),
  bnNikah: cloth('#7b1f52', 'TENDA & PELAMINAN', '#ffe9b8', 'Sewa untuk segala acara', '#ffffff'),
  bnServis: cloth('#0f3f36', 'SERVIS AC', '#ffffff', 'Cuci • Isi Freon • Bongkar Pasang', '#c8f26a'),
});
/** Greetings hung out on the four celebrations (see Festive.ts). */
export const GREETINGS = {
  natal: ['fsNatal', 'fsNatal2'], lebaran: ['fsLebaran', 'fsLebaran2'], imlek: ['fsImlek', 'fsImlek2'], merdeka: ['fsMerdeka', 'fsMerdeka2'],
} as const satisfies Record<Holiday, readonly [string, string]>;

/** Small pictures for both ends of a greeting; r is half their height. */
const MOTIF: Record<Holiday, (c: Ctx, r: number) => void> = {
  natal: (c, r) => {
    c.fillStyle = '#2fae5a';
    for (const y of [-0.75, -0.3, 0.15]) {
      c.beginPath();
      c.moveTo(0, r * (y - 0.25));
      c.lineTo(r * (0.55 + y * 0.35), r * (y + 0.55));
      c.lineTo(-r * (0.55 + y * 0.35), r * (y + 0.55));
      c.fill();
    }
    c.fillStyle = '#7a4a26';
    c.fillRect(-r * 0.1, r * 0.7, r * 0.2, r * 0.25);
    for (const [x, y] of [[0, -0.95], [-0.12, -0.35], [0.2, 0.05], [-0.25, 0.45]]) disc(c, x * r, y * r, r * 0.1, '#ffd400');
  },
  lebaran: (c, r) => {
    c.save();
    c.rotate(Math.PI / 4);
    const k = (r * 1.2) / 4;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      c.fillStyle = (i + j) % 2 ? '#c9e05a' : '#4fae4a';
      c.fillRect((i - 2) * k, (j - 2) * k, k + 0.5, k + 0.5);
    }
    c.restore();
  },
  imlek: (c, r) => {
    c.fillStyle = '#ffd34d';
    c.fillRect(-r * 0.3, -r * 0.75, r * 0.6, r * 1.45);
    c.fillRect(-r * 0.05, -r, r * 0.1, r * 2);
    c.fillStyle = '#ff5a3c';
    c.beginPath();
    c.ellipse(0, 0, r * 0.75, r * 0.58, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#ffd34d';
    c.lineWidth = r * 0.06;
    for (const k of [0.25, 0.75]) {
      c.beginPath();
      c.ellipse(0, 0, r * k, r * 0.58, 0, 0, Math.PI * 2);
      c.stroke();
    }
  },
  merdeka: (c, r) => {
    c.fillStyle = '#e8d9a8';
    c.fillRect(-r * 0.65, -r * 0.9, r * 0.1, r * 1.8);
    c.fillStyle = '#d8121f';
    c.fillRect(-r * 0.55, -r * 0.85, r * 1.15, r * 0.4);
    c.fillStyle = '#ffffff';
    c.fillRect(-r * 0.55, -r * 0.45, r * 1.15, r * 0.4);
  },
};
const greeting = (day: Holiday, bg: string, top: () => string, topInk: string, line: string, ink: string, edge: string) => (c: Ctx, w: number, h: number) => {
  cloth(bg, '', topInk, '', ink)(c, w, h);
  band(c, w, h, 0, 0.07, edge);
  band(c, w, h, 0.93, 1, edge);
  text(c, top(), w / 2, h * 0.4, h * 0.36, topInk, '900 {}px "Arial Narrow", Arial, sans-serif', w * 0.67);
  text(c, line, w / 2, h * 0.75, h * 0.17, ink, undefined, w * 0.67);
  for (const x of [0.075, 0.925]) {
    c.save();
    c.translate(w * x, h * 0.5);
    MOTIF[day](c, h * 0.36);
    c.restore();
  }
};
Object.assign(DECALS, {
  fsNatal: greeting('natal', '#a8141c', () => 'SELAMAT NATAL', '#ffffff', 'Damai dan sukacita untuk semua', '#ffe08a', '#1b7a3d'),
  fsNatal2: greeting('natal', '#12502f', () => 'SELAMAT HARI NATAL', '#ffe08a', 'Warga RT 05 / RW 03', '#ffffff', '#c4161c'),
  fsLebaran: greeting('lebaran', '#0f6b3c', () => 'SELAMAT IDUL FITRI', '#ffe27a', 'Mohon maaf lahir dan batin', '#ffffff', '#f4c430'),
  fsLebaran2: greeting('lebaran', '#f7f3df', () => 'MINAL AIDIN WAL FAIZIN', '#0f6b3c', 'Hati-hati di jalan, salam untuk keluarga', '#8a5a10', '#1f8a4c'),
  fsImlek: greeting('imlek', '#c1121a', () => 'GONG XI FA CAI', '#ffd34d', 'Selamat Tahun Baru Imlek', '#ffffff', '#f4c430'),
  fsImlek2: greeting('imlek', '#8f0c14', () => 'SELAMAT IMLEK', '#ffd34d', 'Sehat, bahagia, banyak rezeki', '#ffe9b0', '#f4c430'),
  fsMerdeka: greeting('merdeka', '#c8101c', () => 'DIRGAHAYU INDONESIA', '#ffffff', 'Merdeka! Sekali merdeka tetap merdeka', '#ffe9b0', '#ffffff'),
  fsMerdeka2: greeting('merdeka', '#f7f5ef', () => `HUT RI KE-${new Date().getFullYear() - 1945}`, '#c8101c', 'Lomba 17-an, ayo ikut!', '#222222', '#c8101c'),
});
export type BannerKey = (typeof BANNERS)[number] | (typeof GREETINGS)[Holiday][number];

export type DecalKey = keyof typeof DECALS | BannerKey;

export const DECAL_COLS = 4;
export const DECAL_ROWS = 16;
/** The last four rows hold small vehicle badges, eight across and sixteen down. */
const BADGE_ROW = 12;
export const BADGES = [...new Set(Object.values(VEHICLE_DEFS).flatMap((d) => d.badge))].filter(Boolean);

export function paintBadges(c: Ctx, w: number, h: number): void {
  const cw = w / 8, ch = h / (DECAL_ROWS * 4);
  BADGES.forEach((name, i) => {
    c.save();
    c.translate((i % 8) * cw, (BADGE_ROW * 4 + Math.floor(i / 8)) * ch);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.font = `${/[a-z]/.test(name) ? 'italic ' : ''}900 ${Math.round(ch * 0.8)}px ${SANS}`;
    c.strokeStyle = 'rgba(25,28,32,0.75)';
    c.lineWidth = ch * 0.12;
    c.strokeText(name, cw / 2, ch * 0.54, cw * 0.94);
    c.fillStyle = '#e2e7ea';
    c.fillText(name, cw / 2, ch * 0.54, cw * 0.94);
    c.restore();
  });
}

/** Raised maker or model lettering centred at p, `w` metres wide (8:1). */
export function badge(b: QuadSink, name: string, p: V3, right: V3, w: number): void {
  const i = BADGES.indexOf(name);
  if (i < 0) return;
  const h = w / 8;
  const at = (s: number, t: number): V3 => [p[0] + (right[0] * s * w) / 2, p[1] + (t * h) / 2, p[2] + (right[2] * s * w) / 2];
  const u = (i % 8) / 8, v = 1 - (BADGE_ROW * 4 + Math.floor(i / 8) + 1) / (DECAL_ROWS * 4), dv = 1 / (DECAL_ROWS * 4), e = 0.0006;
  b.quad(at(-1, -1), at(1, -1), at(1, 1), at(-1, 1), [1, 1, 1], [u + e, v + e, u + 0.125 - e, v + e, u + 0.125 - e, v + dv - e, u + e, v + dv - e]);
}

/** UVs of one lettering cell, for corners bl, br, tr, tl. */
export function decalUV(key: DecalKey): number[] {
  const i = (Object.keys(DECALS) as DecalKey[]).indexOf(key);
  const u = (i % DECAL_COLS) / DECAL_COLS;
  const v = 1 - (Math.floor(i / DECAL_COLS) + 1) / DECAL_ROWS;
  const du = 1 / DECAL_COLS, dv = 1 / DECAL_ROWS, e = 0.001;
  return [u + e, v + e, u + du - e, v + e, u + du - e, v + dv - e, u + e, v + dv - e];
}

type V3 = [number, number, number];
interface QuadSink { quad(a: V3, b: V3, c: V3, d: V3, col: V3, uv: number[]): void }

/** Lettering bent to a surface: `at` gives the point for u left to right, v bottom to top. */
export function wrapDecal(b: QuadSink, key: DecalKey, at: (u: number, v: number) => V3, nu = 6, nv = 2): void {
  const [u0, v0, u1, , , v1] = decalUV(key);
  const U = (i: number) => u0 + ((u1 - u0) * i) / nu, T = (j: number) => v0 + ((v1 - v0) * j) / nv;
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    b.quad(at(i / nu, j / nv), at((i + 1) / nu, j / nv), at((i + 1) / nu, (j + 1) / nv), at(i / nu, (j + 1) / nv), [1, 1, 1], [U(i), T(j), U(i + 1), T(j), U(i + 1), T(j + 1), U(i), T(j + 1)]);
  }
}

/** Lettering centred at p, reading along `right`, `w` metres wide (4:1). */
export function decal(b: QuadSink, key: DecalKey, p: V3, right: V3, w: number, h = w / 4): void {
  const at = (s: number, t: number): V3 => [p[0] + (right[0] * s * w) / 2, p[1] + (t * h) / 2, p[2] + (right[2] * s * w) / 2];
  b.quad(at(-1, -1), at(1, -1), at(1, 1), at(-1, 1), [1, 1, 1], decalUV(key));
}
export const FRONT: V3 = [1, 0, 0];
export const REAR: V3 = [-1, 0, 0];
/** Reading direction on the +x (s = 1) or -x (s = -1) flank. */
export const flank = (s: number): V3 => [0, 0, -s];

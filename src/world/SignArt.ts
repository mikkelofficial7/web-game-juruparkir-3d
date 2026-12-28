// Name boards of the public places (Facilities.ts), packed onto the lower half
// of the PlaceArt sheet. Wording is generic on purpose: no real place names.

type Ctx = CanvasRenderingContext2D;
type Icon = 'shield' | 'flame' | 'crescent' | 'cross' | 'wheel' | 'book' | 'p';
interface Board { text: string; bg: string; ink: string; w: number; icon?: Icon; edge?: string; font?: string }

const SERIF = 'Georgia, "Times New Roman", serif';
const BLUE = '#1d57a8', RED = '#b8141c', GREEN = '#12693f', DARK = '#33475f';

const BOARD = {
  polisi: { text: 'KANTOR POLISI SEKTOR', bg: DARK, ink: '#f3f4f4', w: 817, icon: 'shield' },
  polisiBig: { text: 'POLISI', bg: '#3b2a20', ink: '#f2b90c', w: 400 },
  jaga: { text: 'PENJAGAAN', bg: '#16181b', ink: '#f3f4f4', w: 400 },
  damkar: { text: 'PEMADAM KEBAKARAN', bg: RED, ink: '#ffffff', w: 722, icon: 'flame' },
  tk: { text: 'TAMAN KANAK-KANAK', bg: '#e98a1c', ink: '#ffffff', w: 627, icon: 'book' },
  sd: { text: 'SEKOLAH DASAR NEGERI', bg: '#a3202a', ink: '#ffffff', w: 703, icon: 'book' },
  smp: { text: 'SMP NEGERI', bg: '#1c3f7d', ink: '#ffffff', w: 460, icon: 'book' },
  sma: { text: 'SMA NEGERI', bg: '#5f6b78', ink: '#ffffff', w: 460, icon: 'book' },
  smk: { text: 'SMK NEGERI', bg: '#0f7d74', ink: '#ffffff', w: 460, icon: 'book' },
  madrasah: { text: 'MADRASAH', bg: GREEN, ink: '#ffffff', w: 440, icon: 'crescent' },
  kampus: { text: 'UNIVERSITAS', bg: '#1f2f56', ink: '#e9c766', w: 480, icon: 'book' },
  sekolah: { text: 'SEKOLAH', bg: '#1d5fa3', ink: '#ffffff', w: 400, icon: 'book' },
  masjid: { text: 'MASJID', bg: GREEN, ink: '#f4e3a4', w: 380, icon: 'crescent', font: SERIF },
  musholla: { text: 'MUSHOLLA', bg: GREEN, ink: '#ffffff', w: 460, icon: 'crescent', font: SERIF },
  gereja: { text: 'GEREJA', bg: '#5a3a26', ink: '#f6f1e4', w: 380, icon: 'cross', font: SERIF },
  vihara: { text: 'VIHARA', bg: '#8c1518', ink: '#f0c558', w: 400, icon: 'wheel', font: SERIF, edge: '#d9a534' },
  kelenteng: { text: 'KELENTENG', bg: '#17120f', ink: '#f0c558', w: 440, font: SERIF, edge: '#d9a534' },
  pasar: { text: 'PASAR TRADISIONAL', bg: '#5d92bd', ink: '#ffffff', w: 722 },
  mal: { text: 'MAL RAYA KOTA', bg: '#f4f1ea', ink: '#c9861c', w: 570 },
  padang: { text: 'RUMAH MAKAN PADANG', bg: '#c4161c', ink: '#ffe14a', w: 703, edge: '#f3c21d' },
  bakso: { text: 'BAKSO & MIE AYAM', bg: '#f3c21d', ink: '#b3151b', w: 589 },
  laut: { text: 'SEAFOOD & PECEL LELE', bg: '#f7f4ea', ink: '#c4161c', w: 684, edge: BLUE },
  kopi: { text: 'KEDAI KOPI', bg: '#2b211b', ink: '#ead9b8', w: 420, font: SERIF },
  ayam: { text: 'AYAM GORENG', bg: '#d5231d', ink: '#ffffff', w: 500 },
  resto: { text: 'RESTORAN KELUARGA', bg: '#5c2d1a', ink: '#f2d9a0', w: 646, font: SERIF },
  apartemen: { text: 'APARTEMEN', bg: '#23282d', ink: '#e7d9b6', w: 500 },
  rusun: { text: 'RUMAH SUSUN', bg: '#1d6a8c', ink: '#ffffff', w: 520 },
  hotel: { text: 'HOTEL', bg: '#2a2420', ink: '#e8c26a', w: 300, font: SERIF },
  wisma: { text: 'WISMA KANTOR', bg: '#d9cbb8', ink: '#1f5f8c', w: 560 },
  lurah: { text: 'KANTOR KELURAHAN', bg: '#1d4a3a', ink: '#ffffff', w: 646, edge: '#e8d9a0' },
  dinas: { text: 'KANTOR PEMERINTAH', bg: '#1d4a3a', ink: '#ffffff', w: 665, edge: '#e8d9a0' },
  rw: { text: 'SEKRETARIAT RW', bg: '#1b6b3f', ink: '#ffffff', w: 560 },
  halte: { text: 'HALTE BUS', bg: '#17468f', ink: '#ffffff', w: 290 },
  stasiun: { text: 'STASIUN', bg: '#1d3f7c', ink: '#ffffff', w: 240 },
  terminal: { text: 'TERMINAL BUS', bg: '#0f5a3c', ink: '#ffffff', w: 370 },
  kelab: { text: 'BAR & RESTO', bg: '#141416', ink: '#e8b43a', w: 330, font: SERIF },
  parkirG: { text: 'GEDUNG PARKIR', bg: '#1766bd', ink: '#ffffff', w: 608, icon: 'p' },
  maks: { text: 'MAKS. 2,1 M', bg: '#f5c211', ink: '#17191c', w: 440 },
  sisa: { text: 'TERSEDIA 128', bg: '#0e1210', ink: '#35e06a', w: 440, font: '"Courier New", monospace' },
} as const satisfies Record<string, Board>;

const ART = { poster1: [200, 240], poster2: [200, 240], poster3: [200, 240], poster4: [200, 240], menu: [560, 150], emblem: [150, 150] } as const;

export type SignKey = keyof typeof BOARD | keyof typeof ART;
const H = 72, GAP = 4;

/** Shelves of boards from `top` down: x, y, width, height of each. */
export function packSigns(top: number, width: number): Record<SignKey, readonly [number, number, number, number]> {
  const all: Array<[SignKey, number, number]> = [
    ...(Object.keys(ART) as Array<keyof typeof ART>).map((k): [SignKey, number, number] => [k, ART[k][0], ART[k][1]]),
    ...(Object.keys(BOARD) as Array<keyof typeof BOARD>).map((k): [SignKey, number, number] => [k, BOARD[k].w, H]).sort((a, b) => b[1] - a[1]),
  ];
  const out = {} as Record<SignKey, readonly [number, number, number, number]>;
  const rows: Array<{ x: number; y: number; h: number }> = [];
  let end = top;
  for (const [key, w, h] of all) {
    let row = rows.find((r) => r.h === h && r.x + w <= width);
    if (!row) {
      const tall = h > H ? rows.find((r) => r.h >= h && r.x + w <= width) : undefined;
      if (tall) row = tall;
      else {
        rows.push((row = { x: 0, y: end, h }));
        end += h + GAP;
      }
    }
    out[key] = [row.x, row.y, w, h];
    row.x += w + GAP;
  }
  return out;
}

/** Width over height of a board, to hang it undistorted. */
export const signRatio = (key: SignKey): number => (key in ART ? ART[key as keyof typeof ART][0] / ART[key as keyof typeof ART][1] : BOARD[key as keyof typeof BOARD].w / H);

function icon(c: Ctx, kind: Icon, x: number, y: number, r: number, ink: string, bg: string): void {
  c.fillStyle = c.strokeStyle = ink;
  c.lineWidth = r * 0.2;
  c.beginPath();
  if (kind === 'shield') {
    c.moveTo(x, y - r); c.quadraticCurveTo(x + r * 0.5, y - r * 0.7, x + r * 0.85, y - r * 0.75); c.quadraticCurveTo(x + r * 0.9, y + r * 0.5, x, y + r); c.quadraticCurveTo(x - r * 0.9, y + r * 0.5, x - r * 0.85, y - r * 0.75); c.quadraticCurveTo(x - r * 0.5, y - r * 0.7, x, y - r);
    c.fillStyle = '#e8b323'; c.fill();
    c.fillStyle = '#7a2a1c'; c.beginPath();
    for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, q = r * (i % 2 ? 0.22 : 0.52); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    c.fill();
  } else if (kind === 'flame') {
    c.moveTo(x, y - r); c.bezierCurveTo(x + r * 0.2, y - r * 0.3, x + r * 0.9, y, x + r * 0.55, y + r * 0.65); c.quadraticCurveTo(x, y + r * 1.15, x - r * 0.55, y + r * 0.65); c.bezierCurveTo(x - r * 0.9, y + r * 0.1, x - r * 0.1, y - r * 0.2, x, y - r); c.fill();
    c.fillStyle = '#f5b21c'; c.beginPath(); c.ellipse(x, y + r * 0.45, r * 0.26, r * 0.4, 0, 0, 7); c.fill();
  } else if (kind === 'crescent') {
    c.arc(x, y, r * 0.85, 0, 7); c.fill();
    c.fillStyle = bg; c.beginPath(); c.arc(x + r * 0.34, y - r * 0.1, r * 0.7, 0, 7); c.fill();
    c.fillStyle = ink; c.beginPath();
    for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, q = r * (i % 2 ? 0.13 : 0.32); c.lineTo(x + r * 0.45 + Math.cos(a) * q, y - r * 0.1 + Math.sin(a) * q); }
    c.fill();
  } else if (kind === 'cross') {
    c.fillRect(x - r * 0.13, y - r, r * 0.26, r * 2);
    c.fillRect(x - r * 0.6, y - r * 0.5, r * 1.2, r * 0.26);
  } else if (kind === 'wheel') {
    c.arc(x, y, r * 0.8, 0, 7);
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 4; c.moveTo(x - Math.cos(a) * r * 0.8, y - Math.sin(a) * r * 0.8); c.lineTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8); }
    c.stroke();
  } else if (kind === 'book') {
    c.moveTo(x, y - r * 0.45); c.quadraticCurveTo(x - r * 0.5, y - r * 0.85, x - r, y - r * 0.5); c.lineTo(x - r, y + r * 0.6); c.quadraticCurveTo(x - r * 0.5, y + r * 0.3, x, y + r * 0.7); c.quadraticCurveTo(x + r * 0.5, y + r * 0.3, x + r, y + r * 0.6); c.lineTo(x + r, y - r * 0.5); c.quadraticCurveTo(x + r * 0.5, y - r * 0.85, x, y - r * 0.45); c.fill();
    c.fillStyle = bg; c.fillRect(x - r * 0.05, y - r * 0.45, r * 0.1, r * 1.1);
  } else {
    c.roundRect(x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8, r * 0.3); c.fill();
    c.fillStyle = bg; c.font = `900 ${r * 1.7}px Arial`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('P', x, y + r * 0.1);
  }
}

const POSTERS: Record<'poster1' | 'poster2' | 'poster3' | 'poster4', [string, string, string[]]> = {
  poster1: ['#d9241f', '#ffe14a', ['DISKON', '50%']],
  poster2: ['#10182e', '#f2c14b', ['BIOSKOP', 'LANTAI 3']],
  poster3: ['#efe3cf', '#4a2c1a', ['KOPI', 'SUSU']],
  poster4: ['#e9739a', '#ffffff', ['BUSANA', 'BARU']],
};

export function paintSigns(c: Ctx, at: Record<SignKey, readonly [number, number, number, number]>): void {
  for (const key of Object.keys(at) as SignKey[]) {
    const [x, y, w, h] = at[key];
    c.save();
    c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y);
    c.textBaseline = 'middle';
    if (key in BOARD) {
      const b: Board = BOARD[key as keyof typeof BOARD];
      c.fillStyle = b.bg; c.fillRect(0, 0, w, h);
      if (b.edge) { c.strokeStyle = b.edge; c.lineWidth = 7; c.strokeRect(5, 5, w - 10, h - 10); }
      const left = b.icon ? h * 1.02 : 16;
      if (b.icon) icon(c, b.icon, h * 0.56, h / 2, h * 0.36, b.ink, b.bg);
      c.fillStyle = b.ink; c.textAlign = 'center'; c.font = `900 ${h * 0.62}px ${b.font ?? 'Arial, "Helvetica Neue", sans-serif'}`;
      c.fillText(b.text, (left + w - 16) / 2, h * 0.54, w - left - 26);
    } else if (key === 'emblem') {
      c.fillStyle = '#f4f2ea'; c.fillRect(0, 0, w, h);
      icon(c, 'shield', w / 2, h / 2, h * 0.42, '#e8b323', '#f4f2ea');
    } else if (key === 'menu') {
      // Printed cloth with the dishes on it.
      c.fillStyle = '#a5141a'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#f3c21d'; c.fillRect(0, h - 16, w, 16);
      ['NASI', 'AYAM', 'IKAN', 'SOTO', 'ES TEH'].forEach((s, i) => {
        const px = 58 + i * 111, dish = [['#f4efe0', '#ffffff'], ['#9a4d1b', '#c4732c'], ['#7a4a24', '#d98d3c'], ['#d9a02c', '#efcf6a'], ['#9b4a1c', '#c9702a']][i];
        c.fillStyle = '#f7f7f4'; c.beginPath(); c.ellipse(px, 56, 47, 36, 0, 0, 7); c.fill();
        c.fillStyle = dish[0]; c.beginPath(); c.ellipse(px, 55, 34, 24, 0, 0, 7); c.fill();
        c.fillStyle = dish[1]; for (let k = 0; k < 7; k++) { c.beginPath(); c.ellipse(px + Math.cos(k * 2.4) * 19, 54 + Math.sin(k * 2.4) * 12, 9, 6, k, 0, 7); c.fill(); }
        c.fillStyle = '#4f8a35'; c.beginPath(); c.ellipse(px + 20, 66, 10, 5, 0.5, 0, 7); c.fill();
        c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.font = '900 24px Arial'; c.fillText(s, px, 112, 104);
      });
    } else {
      const [bg, ink, words] = POSTERS[key as keyof typeof POSTERS];
      c.fillStyle = bg; c.fillRect(0, 0, w, h);
      c.globalAlpha = 0.25; c.fillStyle = ink; c.beginPath(); c.arc(w * 0.72, h * 0.72, w * 0.46, 0, 7); c.fill(); c.globalAlpha = 1;
      if (key === 'poster3') { c.fillStyle = '#7a4a2c'; c.beginPath(); c.moveTo(62, 130); c.lineTo(138, 130); c.lineTo(126, 226); c.lineTo(74, 226); c.fill(); c.fillStyle = '#e8d2b0'; c.fillRect(66, 134, 68, 30); }
      if (key === 'poster4') { c.fillStyle = '#5b2140'; c.beginPath(); c.arc(100, 118, 17, 0, 7); c.fill(); c.beginPath(); c.moveTo(80, 138); c.lineTo(120, 138); c.lineTo(146, 240); c.lineTo(54, 240); c.fill(); }
      if (key === 'poster2') { c.fillStyle = '#c62a35'; for (let i = 0; i < 5; i++) c.fillRect(24 + i * 32, 140, 24, 74); }
      c.fillStyle = ink; c.textAlign = 'center';
      words.forEach((s, i) => { c.font = `900 ${key === 'poster1' && i ? 82 : 42}px Arial`; c.fillText(s, w / 2, 42 + i * (key === 'poster1' ? 78 : 46), w - 20); });
    }
    c.restore();
  }
}

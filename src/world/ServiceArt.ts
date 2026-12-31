// Name boards of the everyday services (world/Services), on a small sheet of their own.
// Wording is generic: no real company or place names.

type Ctx = CanvasRenderingContext2D;
type Icon = 'coin' | 'cross' | 'mail' | 'book' | 'bolt' | 'ball' | 'car' | 'cart' | 'drop' | 'box' | 'bus' | 'play';
interface Board { text: string; bg: string; ink: string; w: number; icon?: Icon; edge?: string }
export const SERVICE_SHEET = [1024, 1024] as const;
const H = 72, GAP = 4;

const BOARD = {
  bank: { text: 'BANK', bg: '#123f7a', ink: '#ffffff', w: 330, icon: 'coin' },
  bankCo: { text: 'BANK RAKYAT KOTA', bg: '#f4f6f7', ink: '#123f7a', w: 640, icon: 'coin' },
  atm: { text: 'ATM 24 JAM', bg: '#1766bd', ink: '#ffffff', w: 380, icon: 'coin' },
  klinik: { text: 'KLINIK', bg: '#f7fafa', ink: '#0c8f6a', w: 340, icon: 'cross' },
  puskesmas: { text: 'PUSKESMAS', bg: '#0c8f4f', ink: '#ffffff', w: 460, icon: 'cross' },
  dokter: { text: 'PRAKTIK DOKTER', bg: '#1d6fa3', ink: '#ffffff', w: 560, icon: 'cross' },
  apotek: { text: 'APOTEK', bg: '#0c8f4f', ink: '#ffffff', w: 360, icon: 'cross' },
  pos: { text: 'KANTOR POS', bg: '#ee6b1f', ink: '#ffffff', w: 460, icon: 'mail' },
  perpus: { text: 'PERPUSTAKAAN', bg: '#23405f', ink: '#f2d9a0', w: 540, icon: 'book' },
  swalayan: { text: 'SWALAYAN', bg: '#c4161c', ink: '#ffffff', w: 440, icon: 'cart' },
  segar: { text: 'SEGAR · HEMAT · LENGKAP', bg: '#f3c21d', ink: '#b3151b', w: 640 },
  gudang: { text: 'GUDANG', bg: '#3b454d', ink: '#ffffff', w: 340, icon: 'box' },
  pabrik: { text: 'KAWASAN INDUSTRI', bg: '#3b454d', ink: '#f2b90c', w: 600, icon: 'box' },
  gardu: { text: 'GARDU LISTRIK', bg: '#f2b90c', ink: '#17191c', w: 500, icon: 'bolt' },
  awas: { text: 'AWAS! TEGANGAN TINGGI', bg: '#f2b90c', ink: '#b3151b', w: 640, icon: 'bolt', edge: '#17191c' },
  pompa: { text: 'RUMAH POMPA', bg: '#1766bd', ink: '#ffffff', w: 460, icon: 'drop' },
  gor: { text: 'GELANGGANG OLAHRAGA', bg: '#0f5aa5', ink: '#ffffff', w: 680, icon: 'ball' },
  dealer: { text: 'DEALER MOBIL', bg: '#16181b', ink: '#ffffff', w: 460, icon: 'car' },
  motor: { text: 'DEALER MOTOR', bg: '#c4161c', ink: '#ffffff', w: 460, icon: 'car' },
  bus: { text: 'BUS STOP', bg: '#1c57a5', ink: '#ffffff', w: 380, icon: 'bus' },
  spklu: { text: 'ISI DAYA MOBIL LISTRIK', bg: '#0c8f6a', ink: '#ffffff', w: 640, icon: 'bolt' },
  main: { text: 'TAMAN BERMAIN', bg: '#e98a1c', ink: '#ffffff', w: 480, icon: 'play' },
} as const satisfies Record<string, Board>;
export type ServiceKey = keyof typeof BOARD;

const AT = (() => {
  const out = {} as Record<ServiceKey, readonly [number, number, number, number]>, rows: Array<{ x: number; y: number }> = [];
  for (const key of (Object.keys(BOARD) as ServiceKey[]).sort((a, b) => BOARD[b].w - BOARD[a].w)) {
    const w = BOARD[key].w;
    let row = rows.find((r) => r.x + w <= SERVICE_SHEET[0]);
    if (!row) rows.push((row = { x: 0, y: rows.length * (H + GAP) }));
    out[key] = [row.x, row.y, w, H];
    row.x += w + GAP;
  }
  return out;
})();
export const SERVICE_BOARDS: Readonly<Record<ServiceKey, readonly [number, number, number, number]>> = AT;
export const serviceRatio = (key: ServiceKey): number => BOARD[key].w / H;
export function serviceUV(key: ServiceKey): number[] {
  const [x, y, w, h] = AT[key], [W, T] = SERVICE_SHEET, u0 = (x + 1) / W, u1 = (x + w - 1) / W, v0 = 1 - (y + h - 1) / T, v1 = 1 - (y + 1) / T;
  return [u0, v0, u1, v0, u1, v1, u0, v1];
}

function icon(c: Ctx, kind: Icon, x: number, y: number, r: number, ink: string, bg: string): void {
  c.fillStyle = c.strokeStyle = ink;
  c.lineWidth = r * 0.2;
  const path = (...p: Array<[number, number]>) => { c.beginPath(); for (const [u, v] of p) c.lineTo(x + u * r, y + v * r); c.closePath(); };
  const dot = (u: number, v: number, q: number, col = ink) => { c.fillStyle = col; c.beginPath(); c.arc(x + u * r, y + v * r, q * r, 0, 7); c.fill(); };
  if (kind === 'coin') { path([-0.9, -0.3], [0, -0.95], [0.9, -0.3]); c.fill(); for (const u of [-0.6, -0.1, 0.4]) c.fillRect(x + u * r, y - r * 0.15, r * 0.22, r * 0.7); c.fillRect(x - r * 0.9, y + r * 0.65, r * 1.8, r * 0.25); }
  else if (kind === 'cross') { c.fillRect(x - r * 0.3, y - r * 0.9, r * 0.6, r * 1.8); c.fillRect(x - r * 0.9, y - r * 0.3, r * 1.8, r * 0.6); }
  else if (kind === 'mail') { c.fillRect(x - r * 0.95, y - r * 0.65, r * 1.9, r * 1.3); c.strokeStyle = bg; c.beginPath(); c.moveTo(x - r * 0.9, y - r * 0.55); c.lineTo(x, y + r * 0.15); c.lineTo(x + r * 0.9, y - r * 0.55); c.stroke(); }
  else if (kind === 'book') { path([0, -0.45], [-0.95, -0.7], [-0.95, 0.5], [0, 0.75], [0.95, 0.5], [0.95, -0.7]); c.fill(); c.fillStyle = bg; c.fillRect(x - r * 0.05, y - r * 0.4, r * 0.1, r * 1.1); }
  else if (kind === 'bolt') { path([0.2, -1], [-0.6, 0.15], [-0.05, 0.15], [-0.2, 1], [0.6, -0.2], [0.05, -0.2]); c.fill(); }
  else if (kind === 'ball') { dot(0, 0, 0.9); c.strokeStyle = bg; c.lineWidth = r * 0.12; for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * r * 1.15, y, r * 0.8, 0, 7); c.stroke(); } c.beginPath(); c.moveTo(x, y - r); c.lineTo(x, y + r); c.stroke(); }
  else if (kind === 'car') { path([-0.95, 0.35], [-0.95, -0.05], [-0.55, -0.15], [-0.3, -0.6], [0.4, -0.6], [0.65, -0.15], [0.95, -0.05], [0.95, 0.35]); c.fill(); for (const u of [-0.5, 0.5]) { dot(u, 0.38, 0.28, bg); dot(u, 0.38, 0.19); } }
  else if (kind === 'cart') { path([-0.6, -0.5], [0.9, -0.5], [0.65, 0.25], [-0.4, 0.25]); c.fill(); c.beginPath(); c.moveTo(x - r, y - r * 0.8); c.lineTo(x - r * 0.65, y - r * 0.8); c.lineTo(x - r * 0.4, y + r * 0.4); c.stroke(); for (const u of [-0.2, 0.5]) dot(u, 0.65, 0.2); }
  else if (kind === 'drop') { c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x + r, y + r * 0.2, x, y + r * 0.9); c.quadraticCurveTo(x - r, y + r * 0.2, x, y - r); c.fill(); }
  else if (kind === 'box') { c.fillRect(x - r * 0.85, y - r * 0.35, r * 1.7, r * 1.15); path([-1, -0.35], [0, -0.95], [1, -0.35]); c.fill(); c.fillStyle = bg; c.fillRect(x - r * 0.4, y, r * 0.8, r * 0.8); }
  else if (kind === 'bus') { c.beginPath(); c.roundRect(x - r * 0.75, y - r * 0.9, r * 1.5, r * 1.6, r * 0.2); c.fill(); c.fillStyle = bg; c.fillRect(x - r * 0.58, y - r * 0.65, r * 1.16, r * 0.65); for (const u of [-0.42, 0.42]) { dot(u, 0.38, 0.14, bg); dot(u, 0.78, 0.18); } }
  else { path([-0.9, 0.9], [-0.1, -0.8], [0.1, -0.8], [0.9, 0.9], [0.6, 0.9], [0, -0.4], [-0.6, 0.9]); c.fill(); dot(0.45, -0.55, 0.22); }
}

export function paintServices(c: Ctx, w: number, h: number): void {
  c.fillStyle = '#f4f4f2'; c.fillRect(0, 0, w, h);
  for (const key of Object.keys(AT) as ServiceKey[]) {
    const [x, y, bw, bh] = AT[key], b: Board = BOARD[key];
    c.save();
    c.beginPath(); c.rect(x, y, bw, bh); c.clip(); c.translate(x, y);
    c.textBaseline = 'middle'; c.textAlign = 'center';
    c.fillStyle = b.bg; c.fillRect(0, 0, bw, bh);
    if (b.edge) { c.strokeStyle = b.edge; c.lineWidth = 7; c.strokeRect(5, 5, bw - 10, bh - 10); }
    const left = b.icon ? bh * 1.05 : 16;
    if (b.icon) icon(c, b.icon, bh * 0.58, bh / 2, bh * 0.34, b.ink, b.bg);
    c.fillStyle = b.ink; c.font = `900 ${bh * 0.6}px Arial, "Helvetica Neue", sans-serif`;
    c.fillText(b.text, (left + bw - 16) / 2, bh * 0.54, bw - left - 26);
    c.restore();
  }
}

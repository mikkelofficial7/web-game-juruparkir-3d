// What shows through the glass of a shop: four rooms (minimarket, coffee shop,
// restaurant, general store), each drawn in perspective behind a glazed front of
// five bays with double doors in the middle. A frontage takes the bays that fit it.

type Ctx = CanvasRenderingContext2D;
type Rnd = () => number;
type P = [number, number];
/** A point on some flat thing in the room: along it, and up (m). */
type Plane = (a: number, y: number) => P;

export type FrontKind = 'mart' | 'coffee' | 'resto' | 'store';
const KINDS: FrontKind[] = ['mart', 'coffee', 'resto', 'store'];

/** One front in pixels, and in metres. */
const W = 1280, H = 592, WIDE = 5.8, HIGH = 2.69, S = H / HIGH;
export const FRONT_SHEET: [number, number] = [W * 2, H * 2];
/** Where the five bays end, as shares of the width; the doors are the third. */
const BAYS = [0, 0.175, 0.35, 0.65, 0.825, 1];
const DOOR = 2;

/** Some bays of a front, with where the doors are across them (0 left, 1 right). */
export interface FrontPick { uv: number[]; door: [number, number] }

/**
 * The bays that fill a frontage of this shape with the least stretching.
 * `clear` keeps one side of the doors free for what stands outside.
 */
export function pickFront(kind: FrontKind, width: number, height: number, vary = 0, clear?: 'left' | 'right'): FrontPick {
  const want = (width / height) * (HIGH / WIDE);
  let best: [number, number] = [0, 5], cost = Infinity;
  for (let a = 0; a <= DOOR; a++) for (let b = DOOR + 1; b <= 5; b++) {
    if (clear === 'right' && (b < 4 || a === 1 || (a === 0 && b < 5))) continue;
    if (clear === 'left' && a === DOOR) continue;
    // Among those that fit about as well, `vary` (0 to 1) decides.
    const c = Math.abs(Math.log((BAYS[b] - BAYS[a]) / want)) + ((a * 0.34 + (b - a) * 0.5 + vary) % 1) * 0.12;
    if (c < cost) { cost = c; best = [a, b]; }
  }
  const [f0, f1] = [BAYS[best[0]], BAYS[best[1]]], i = KINDS.indexOf(kind), e = 0.0012;
  const u = (f: number) => ((i % 2) + f) / 2, v = i < 2 ? 0.5 : 0;
  const [u0, u1, v0, v1] = [u(f0) + e, u(f1) - e, v + e, v + 0.5 - e];
  return { uv: [u0, v0, u1, v0, u1, v1, u0, v1], door: [(BAYS[DOOR] - f0) / (f1 - f0), (BAYS[DOOR + 1] - f0) / (f1 - f0)] };
}

// --- The room: x from -2.9 to 2.9, y up from the floor, d into the shop (m) ---

const EYE = 1.45, FAR = 5, DEPTH = 4, HALF = WIDE / 2;
const at = (x: number, y: number, d: number): P => {
  const k = (FAR / (FAR + d)) * S;
  return [W / 2 + x * k, H - EYE * S - (y - EYE) * k];
};
const facing = (d: number): Plane => (x, y) => at(x, y, d);
const along = (x: number): Plane => (d, y) => at(x, y, d);

const tone = (hex: string, k: number): string => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.min(255, Math.round(v * k))).join(',')})`;
};
function poly(c: Ctx, pts: P[], col: string | CanvasGradient): void {
  c.fillStyle = col;
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.fill();
}
const sheet = (c: Ctx, p: Plane, a0: number, a1: number, y0: number, y1: number, col: string | CanvasGradient) => poly(c, [p(a0, y0), p(a1, y0), p(a1, y1), p(a0, y1)], col);
function line(c: Ctx, a: P, b: P, col: string, w: number): void {
  c.strokeStyle = col;
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(...a);
  c.lineTo(...b);
  c.stroke();
}
function oval(c: Ctx, x: number, y: number, rx: number, ry: number, col: string | CanvasGradient): void {
  c.fillStyle = col;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}
/** A box standing in the room, with the sides the eye can see. */
function box(c: Ctx, x0: number, x1: number, y0: number, y1: number, d0: number, d1: number, col: string, front = 1): void {
  if (x1 < 0) sheet(c, along(x1), d0, d1, y0, y1, tone(col, 0.68));
  if (x0 > 0) sheet(c, along(x0), d0, d1, y0, y1, tone(col, 0.62));
  if (y1 < EYE) poly(c, [at(x0, y1, d0), at(x1, y1, d0), at(x1, y1, d1), at(x0, y1, d1)], tone(col, 1.14));
  if (y0 > EYE) poly(c, [at(x0, y0, d0), at(x1, y0, d0), at(x1, y0, d1), at(x0, y0, d1)], tone(col, 0.5));
  sheet(c, facing(d0), x0, x1, y0, y1, tone(col, front));
}
/** Upright planks or grain over a wooden face. */
function wood(c: Ctx, p: Plane, a0: number, a1: number, y0: number, y1: number, r: Rnd, plank = 0.12): void {
  for (let a = a0; a < a1 - 0.01; a += plank) {
    sheet(c, p, a, Math.min(a1, a + plank), y0, y1, `rgba(${r() < 0.5 ? '40,20,8' : '255,214,160'},${0.03 + r() * 0.09})`);
    line(c, p(a, y0), p(a, y1), 'rgba(35,18,8,0.35)', 1);
    for (let k = 0; k < 2; k++) { const g = a + r() * plank; if (g < a1) line(c, p(g, y0), p(g, y1), 'rgba(50,26,10,0.12)', 1); }
  }
}

// --- Goods ---

type Stock = 'bags' | 'cans' | 'bottles' | 'packs' | 'tubs' | 'bowls' | 'pans' | 'mixed';
const BRIGHT = ['#d23a32', '#e8b42c', '#2f6fb8', '#3f9a50', '#e07a2a', '#8a4a9c', '#d8dde0', '#1d95a2', '#74492f', '#cf4b7c'];
const PLASTIC = ['#2f78c4', '#c93a3a', '#43a05a', '#dcdcd6', '#e08a34', '#3aa3ad', '#a052a0'];
const STEEL = ['#a9aeb1', '#8d9396', '#bfc3c4'];
/** Look-alike packs, the same as in the shop's own list (see ShopGoods). */
const NAMES: Array<[string, string, string]> = [
  ['Indomia', '#d5262a', '#ffe000'], ['Teh Botul', '#a3121d', '#ffffff'], ['Chitoto', '#e69c08', '#7a1010'], ['Pocori Swet', '#0b62ab', '#ffffff'],
  ['Bengbang', '#5a2a16', '#ffd23c'], ['Mi Sedep', '#e59206', '#b3141c'], ['Ultra Milik', '#1c5cae', '#ffffff'], ['Kapal Epi', '#9a201a', '#ffd23c'],
  ['Tango-o', '#74308a', '#ffffff'], ['Silverquin', '#1f2d5c', '#d9dee6'],
];

function item(c: Ctx, p: Plane, a: number, y: number, w: number, h: number, kind: Stock, col: string, name?: [string, string, string]): void {
  const q = (u: number, v: number): P => p(a + w * u, y + h * v);
  const shape = (pts: P[], fill: string) => poly(c, pts.map(([u, v]) => q(u, v)), fill);
  if (kind === 'bottles') {
    shape([[0.05, 0], [0.95, 0], [0.95, 0.62], [0.66, 0.8], [0.66, 0.92], [0.34, 0.92], [0.34, 0.8], [0.05, 0.62]], col);
    shape([[0.3, 0.9], [0.7, 0.9], [0.7, 1], [0.3, 1]], '#f0eee8');
    shape([[0.05, 0.2], [0.95, 0.2], [0.95, 0.5], [0.05, 0.5]], 'rgba(255,252,240,0.78)');
    shape([[0.7, 0], [0.95, 0], [0.95, 0.62], [0.7, 0.72]], 'rgba(0,0,0,0.2)');
  } else if (kind === 'bags') {
    // Pillow packs: pinched ends, a shine down the left, a badge in the middle.
    shape([[0.06, 0], [0.94, 0], [1, 0.12], [0.96, 0.5], [1, 0.88], [0.94, 1], [0.06, 1], [0, 0.88], [0.04, 0.5], [0, 0.12]], col);
    shape([[0.02, 0.88], [0.98, 0.88], [0.94, 1], [0.06, 1]], 'rgba(255,255,255,0.3)');
    shape([[0.18, 0.52], [0.82, 0.58], [0.82, 0.78], [0.18, 0.72]], 'rgba(255,255,255,0.85)');
    shape([[0.24, 0.12], [0.76, 0.12], [0.66, 0.44], [0.34, 0.44]], 'rgba(255,206,110,0.85)');
    shape([[0.8, 0.05], [0.96, 0.05], [0.96, 0.95], [0.84, 0.95]], 'rgba(0,0,0,0.18)');
  } else if (kind === 'cans') {
    shape([[0.04, 0], [0.96, 0], [0.96, 1], [0.04, 1]], col);
    shape([[0.04, 0.88], [0.96, 0.88], [0.9, 1], [0.1, 1]], '#cfd2d2');
    shape([[0.04, 0.3], [0.96, 0.3], [0.96, 0.6], [0.04, 0.6]], 'rgba(255,255,255,0.7)');
    shape([[0.16, 0], [0.3, 0], [0.3, 0.9], [0.16, 0.9]], 'rgba(255,255,255,0.3)');
    shape([[0.74, 0], [0.96, 0], [0.96, 1], [0.74, 1]], 'rgba(0,0,0,0.24)');
  } else if (kind === 'tubs' || kind === 'bowls') {
    // Pails and basins, stacked rim over rim.
    const n = kind === 'bowls' ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const v = i * (0.5 / n), t = v + 1 - 0.5 + (i === n - 1 ? 0 : 0.02);
      shape([[0.14, v], [0.86, v], [0.98, t], [0.02, t]], col);
      shape([[0.66, v], [0.86, v], [0.98, t], [0.74, t]], 'rgba(0,0,0,0.2)');
      shape([[0, t - 0.05], [1, t - 0.05], [1, t + 0.03], [0, t + 0.03]], tone2(col));
    }
  } else if (kind === 'pans') {
    shape([[0.04, 0], [0.96, 0], [0.96, 0.62], [0.04, 0.62]], col);
    shape([[0.0, 0.6], [1, 0.6], [0.84, 0.8], [0.16, 0.8]], '#c9cdce');
    shape([[0.42, 0.8], [0.58, 0.8], [0.58, 0.95], [0.42, 0.95]], '#2a2a2a');
    shape([[0.14, 0], [0.28, 0], [0.28, 0.6], [0.14, 0.6]], 'rgba(255,255,255,0.45)');
    shape([[0.76, 0], [0.96, 0], [0.96, 0.62], [0.76, 0.62]], 'rgba(0,0,0,0.3)');
  } else {
    shape([[0, 0], [1, 0], [1, 1], [0, 1]], name ? name[1] : col);
    if (!name) { shape([[0.1, 0.5], [0.9, 0.5], [0.9, 0.8], [0.1, 0.8]], 'rgba(255,255,255,0.72)'); shape([[0.2, 0.12], [0.8, 0.12], [0.8, 0.36], [0.2, 0.36]], 'rgba(255,220,150,0.5)'); }
    shape([[0.86, 0], [1, 0], [1, 1], [0.86, 1]], 'rgba(0,0,0,0.2)');
    shape([[0, 0.94], [1, 0.94], [1, 1], [0, 1]], 'rgba(255,255,255,0.35)');
  }
  if (!name) return;
  // The name follows the slope of the shelf.
  const l = q(0.05, 0.5), e = q(0.95, 0.5), wide = Math.hypot(e[0] - l[0], e[1] - l[1]), tall = Math.abs(q(0, 1)[1] - q(0, 0)[1]);
  c.save();
  c.translate((l[0] + e[0]) / 2, (l[1] + e[1]) / 2);
  c.rotate(Math.atan2(e[1] - l[1], e[0] - l[0]));
  c.fillStyle = name[2];
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `italic 900 ${Math.min(tall * 0.62, wide * 0.3)}px Arial, sans-serif`;
  c.fillText(name[0], 0, 0, wide);
  c.restore();
}
const tone2 = (hex: string): string => tone(hex, 1.25);

const SIZE: Record<Exclude<Stock, 'mixed'>, [number, number]> = { bags: [0.17, 0.92], cans: [0.075, 0.55], bottles: [0.085, 0.9], packs: [0.13, 0.74], tubs: [0.24, 0.9], bowls: [0.26, 0.8], pans: [0.26, 0.8] };

/** One board's worth of goods from a0 to a1, in runs of the same thing. */
function row(c: Ctx, p: Plane, a0: number, a1: number, y: number, room: number, stock: Stock, r: Rnd, names = 0): void {
  let a = a0 + 0.01;
  while (a < a1 - 0.03) {
    const kind = stock === 'mixed' ? (['cans', 'bottles', 'packs'] as const)[Math.floor(r() * 3)] : stock;
    const [w0, h0] = SIZE[kind], w = w0 * (0.9 + r() * 0.25), h = Math.min(room * h0 * (0.86 + r() * 0.14), w * 3.2);
    const from = kind === 'pans' ? STEEL : kind === 'tubs' || kind === 'bowls' ? PLASTIC : BRIGHT, col = from[Math.floor(r() * from.length)];
    if (r() < names) {
      const n = NAMES[Math.floor(r() * NAMES.length)], wide = Math.min(0.42, room * 1.5);
      if (a + wide <= a1) { item(c, p, a, y, wide, Math.min(room * 0.78, 0.24), 'packs', col, n); a += wide + 0.015; continue; }
    }
    for (let n = 2 + Math.floor(r() * 4); n > 0 && a + w <= a1; n--) { item(c, p, a, y, w, h, kind, col); a += w * 1.05; }
    if (a + w > a1) break;
    a += 0.012;
  }
}

/** Boards of goods against a back panel; `stocks` from the lowest board up. */
function rack(c: Ctx, p: Plane, a0: number, a1: number, y0: number, y1: number, stocks: Stock[], r: Rnd, o: { back?: string; board?: string; names?: number } = {}): void {
  const n = stocks.length, step = (y1 - y0) / n;
  sheet(c, p, a0, a1, y0, y1, o.back ?? '#b9b4a8');
  stocks.forEach((s, i) => {
    const y = y0 + i * step;
    // Dark under the board above, lighter to the front of this one.
    for (let k = 0; k < 4; k++) sheet(c, p, a0, a1, y + step * (0.5 + k * 0.125), y + step, 'rgba(24,18,12,0.14)');
    row(c, p, a0, a1, y + 0.025, step - 0.05, s, r, o.names ?? 0);
    sheet(c, p, a0, a1, y - 0.012, y + 0.025, o.board ?? '#e2dfd6');
    for (let a = a0 + 0.05; a < a1 - 0.08; a += 0.21) sheet(c, p, a, a + 0.07, y - 0.008, y + 0.018, r() < 0.3 ? '#e4574a' : '#f3dc6a');
    sheet(c, p, a0, a1, y - 0.03, y - 0.012, 'rgba(0,0,0,0.35)');
  });
}

/** A free-standing gondola: goods on the front and on the side that shows. */
function gondola(c: Ctx, x0: number, x1: number, y1: number, d0: number, d1: number, stocks: Stock[], side: Stock[], r: Rnd, names = 0): void {
  shadow(c, x0 - 0.1, x1 + 0.1, d0 - 0.1, d1);
  box(c, x0, x1, 0, y1, d0, d1, '#cfccc4');
  if (x1 < 0) rack(c, along(x1), d0 + 0.03, d1, 0.12, y1, side, r);
  if (x0 > 0) rack(c, along(x0), d0 + 0.03, d1, 0.12, y1, side, r);
  rack(c, facing(d0), x0 + 0.02, x1 - 0.02, 0.12, y1, stocks, r, { names });
}

function shadow(c: Ctx, x0: number, x1: number, d0: number, d1: number, a = 0.22): void {
  for (let i = 0; i < 3; i++) { const e = i * 0.05; poly(c, [at(x0 - e, 0, Math.max(0, d0 - e)), at(x1 + e, 0, Math.max(0, d0 - e)), at(x1 + e, 0, d1), at(x0 - e, 0, d1)], `rgba(30,22,14,${a / 3})`); }
}

/** Upright cooler with lit shelves of drinks behind its door. */
function cooler(c: Ctx, p: Plane, a0: number, a1: number, head: string, name: string, r: Rnd): void {
  sheet(c, p, a0, a1, 0, 2.02, '#d3d6d6');
  sheet(c, p, a0 + 0.02, a1 - 0.02, 1.78, 1.99, head);
  const mid = p((a0 + a1) / 2, 1.885), l = p(a0, 1.885), e = p(a1, 1.885);
  c.save(); c.translate(...mid); c.rotate(Math.atan2(e[1] - l[1], e[0] - l[0])); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const wide = Math.hypot(e[0] - l[0], e[1] - l[1]); c.font = `italic 900 ${Math.min(17, wide * 0.24)}px Arial, sans-serif`; c.fillText(name, 0, 0, wide * 0.86); c.restore();
  sheet(c, p, a0 + 0.04, a1 - 0.04, 0.3, 1.75, '#e9f4f6');
  rack(c, p, a0 + 0.06, a1 - 0.06, 0.32, 1.73, ['bottles', 'bottles', 'cans', 'cans', 'cans'], r, { back: '#dcebee', board: '#f4f7f7' });
  sheet(c, p, a0 + 0.04, a0 + 0.07, 0.32, 1.73, 'rgba(255,255,255,0.9)');
  sheet(c, p, a1 - 0.08, a1 - 0.055, 0.8, 1.3, '#8b9092');
  for (let y = 0.06; y < 0.26; y += 0.05) sheet(c, p, a0 + 0.05, a1 - 0.05, y, y + 0.02, '#8f9495');
}

// --- Room, fittings and people ---

interface Look { wall: string; floor: string; joint: string; ceiling: string; dado?: string }

function room(c: Ctx, look: Look, r: Rnd): void {
  const top = HIGH, l = -HALF, e = HALF;
  const grad = (a: P, b: P, from: string, to: string) => { const g = c.createLinearGradient(a[0], a[1], b[0], b[1]); g.addColorStop(0, from); g.addColorStop(1, to); return g; };
  sheet(c, facing(DEPTH), l, e, 0, top, grad(at(0, top, DEPTH), at(0, 0, DEPTH), tone(look.wall, 1.02), tone(look.wall, 0.86)));
  sheet(c, along(l), 0, DEPTH, 0, top, grad(at(l, 1, 0), at(l, 1, DEPTH), tone(look.wall, 0.7), tone(look.wall, 0.94)));
  sheet(c, along(e), 0, DEPTH, 0, top, grad(at(e, 1, 0), at(e, 1, DEPTH), tone(look.wall, 0.66), tone(look.wall, 0.9)));
  poly(c, [at(l, top, 0), at(e, top, 0), at(e, top, DEPTH), at(l, top, DEPTH)], tone(look.ceiling, 0.9));
  poly(c, [at(l, 0, 0), at(e, 0, 0), at(e, 0, DEPTH), at(l, 0, DEPTH)], grad(at(0, 0, DEPTH), at(0, 0, 0), tone(look.floor, 0.98), tone(look.floor, 0.78)));
  for (let x = l; x < e; x += 0.5) for (let d = 0; d < DEPTH; d += 0.5) poly(c, [at(x, 0, d), at(x + 0.5, 0, d), at(x + 0.5, 0, d + 0.5), at(x, 0, d + 0.5)], `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${r() * 0.06})`);
  for (let x = l; x <= e + 0.01; x += 0.5) line(c, at(x, 0, 0), at(x, 0, DEPTH), look.joint, 1);
  for (let d = 0; d <= DEPTH; d += 0.5) line(c, at(l, 0, d), at(e, 0, d), look.joint, 1);
  if (look.dado) for (const [p, a0, a1] of [[along(l), 0, DEPTH], [along(e), 0, DEPTH], [facing(DEPTH), l, e]] as Array<[Plane, number, number]>) {
    sheet(c, p, a0, a1, 0, 0.95, look.dado); wood(c, p, a0, a1, 0, 0.95, r, 0.16); sheet(c, p, a0, a1, 0.94, 1, tone(look.dado, 1.2));
  }
  // Corners gather shade.
  const back = facing(DEPTH), none = 'rgba(40,28,16,0)', dim = 'rgba(40,28,16,0.24)';
  sheet(c, back, l, l + 0.6, 0, top, grad(back(l, 1), back(l + 0.6, 1), dim, none));
  sheet(c, back, e - 0.6, e, 0, top, grad(back(e, 1), back(e - 0.6, 1), dim, none));
  sheet(c, back, l, e, 0, 0.4, grad(back(0, 0), back(0, 0.4), dim, none));
  sheet(c, back, l, e, top - 0.35, top, grad(back(0, top), back(0, top - 0.35), dim, none));
}

function glow(c: Ctx, x: number, y: number, rad: number, col: string, a: number): void {
  const g = c.createRadialGradient(x, y, 0, x, y, rad);
  g.addColorStop(0, `rgba(${col},${a})`);
  g.addColorStop(1, `rgba(${col},0)`);
  c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(x - rad, y - rad, rad * 2, rad * 2); c.restore();
}
function tubes(c: Ctx): void {
  for (const d of [0.9, 2.3]) for (const x of [-1.9, 0, 1.9]) {
    const y = HIGH - 0.05;
    poly(c, [at(x - 0.62, y, d), at(x + 0.62, y, d), at(x + 0.62, y, d + 0.2), at(x - 0.62, y, d + 0.2)], '#ffffff');
    glow(c, ...at(x, y - 0.05, d), 110, '255,250,236', 0.2);
  }
}
function spots(c: Ctx): void {
  for (const d of [0.7, 2.2]) for (const x of [-2, -0.7, 0.7, 2]) { const [px, py] = at(x, HIGH, d); oval(c, px, py, 14 / (1 + d * 0.3), 4 / (1 + d * 0.3), '#fffaf0'); glow(c, px, py, 70, '255,232,196', 0.26); }
}
function pendant(c: Ctx, x: number, y: number, d: number, shade: string): void {
  const k = (FAR / (FAR + d)) * S, [px, py] = at(x, y, d);
  line(c, at(x, HIGH, d), [px, py - 0.12 * k], '#2b2521', 2);
  c.fillStyle = shade; c.beginPath(); c.moveTo(px - 0.04 * k, py - 0.13 * k); c.quadraticCurveTo(px - 0.17 * k, py - 0.09 * k, px - 0.18 * k, py); c.lineTo(px + 0.18 * k, py); c.quadraticCurveTo(px + 0.17 * k, py - 0.09 * k, px + 0.04 * k, py - 0.13 * k); c.fill();
  oval(c, px, py, 0.18 * k, 0.03 * k, '#fff0c8');
  glow(c, px, py + 0.04 * k, 0.7 * k, '255,196,116', 0.24);
}
function aircon(c: Ctx, side: number): void {
  const p = along(side * HALF);
  sheet(c, p, 1.2, 2.1, 2.02, 2.34, '#eceae4');
  sheet(c, p, 1.2, 2.1, 2.02, 2.08, '#8f8f8a');
  const q = along(side * (HALF - 0.2));
  poly(c, [p(1.2, 2.34), q(1.2, 2.34), q(1.2, 2.06), p(1.2, 2.02)], '#d2d0c9');
  sheet(c, q, 1.2, 2.1, 2.06, 2.34, '#f4f2ec'); sheet(c, q, 1.24, 2.06, 2.07, 2.12, '#7d7d79');
}

/** Somebody at work, from the feet up; what stands in front is drawn over them. */
function person(c: Ctx, x: number, d: number, o: { shirt: string; apron?: string; band?: string; cap?: string; long?: boolean; tall?: number }): void {
  const k = (FAR / (FAR + d)) * S * ((o.tall ?? 1.66) / 1.7), [px, foot] = at(x, 0, d);
  const X = (u: number) => px + u * k, Y = (v: number) => foot - v * k;
  const path = (pts: P[], col: string) => poly(c, pts.map(([u, v]) => [X(u), Y(v)] as P), col);
  const skin = '#c08a63', hair = '#1c1512';
  path([[-0.17, 0], [0.17, 0], [0.19, 0.95], [-0.19, 0.95]], '#2b2d33');
  if (o.long) oval(c, X(0.02), Y(1.47), 0.115 * k, 0.17 * k, hair);
  path([[-0.05, 1.36], [0.05, 1.36], [0.055, 1.5], [-0.055, 1.5]], tone(skin, 0.8));
  // Shoulders, sleeves, forearms folded in front.
  path([[-0.2, 0.88], [0.2, 0.88], [0.2, 1.22], [0.225, 1.34], [0.12, 1.42], [0, 1.4], [-0.12, 1.42], [-0.225, 1.34], [-0.2, 1.22]], o.shirt);
  if (o.band) path([[-0.2, 0.88], [0.2, 0.88], [0.2, 1.16], [-0.2, 1.16]], o.band);
  if (o.band) path([[-0.2, 1.155], [0.2, 1.155], [0.2, 1.185], [-0.2, 1.185]], '#f2f0ea');
  if (o.apron) { path([[-0.13, 0.82], [0.13, 0.82], [0.17, 1.06], [0.1, 1.3], [-0.1, 1.3], [-0.17, 1.06]], o.apron); for (const s of [-1, 1]) line(c, [X(s * 0.09), Y(1.3)], [X(s * 0.06), Y(1.42)], o.apron, k * 0.025); }
  for (const s of [-1, 1]) {
    path([[s * 0.2, 1.38], [s * 0.275, 1.3], [s * 0.285, 1.12], [s * 0.2, 1.12]], tone(o.shirt, 0.86));
    path([[s * 0.21, 1.13], [s * 0.278, 1.13], [s * 0.26, 0.98], [s * 0.05, 0.93], [s * 0.05, 0.99], [s * 0.2, 1.03]], tone(skin, 0.94));
  }
  path([[-0.05, 1.41], [0.05, 1.41], [0, 1.35]], skin);
  // Head: hair behind, face, brows, eyes, nose and mouth.
  oval(c, X(0), Y(1.6), 0.098 * k, 0.125 * k, hair);
  oval(c, X(0), Y(1.565), 0.08 * k, 0.108 * k, skin);
  oval(c, X(0.035), Y(1.55), 0.044 * k, 0.085 * k, 'rgba(90,45,20,0.16)');
  if (o.cap) { path([[-0.1, 1.61], [0.1, 1.61], [0.085, 1.7], [0.03, 1.735], [-0.03, 1.735], [-0.085, 1.7]], o.cap); path([[-0.11, 1.6], [0.11, 1.6], [0.1, 1.625], [-0.1, 1.625]], tone(o.cap, 0.7)); }
  else path([[-0.082, 1.6], [-0.03, 1.655], [0.05, 1.65], [0.084, 1.6], [0.09, 1.68], [0, 1.73], [-0.09, 1.68]], hair);
  for (const s of [-1, 1]) { oval(c, X(s * 0.032), Y(1.565), 0.0095 * k, 0.007 * k, '#1b120d'); line(c, [X(s * 0.05), Y(1.588)], [X(s * 0.02), Y(1.592)], 'rgba(28,18,12,0.55)', k * 0.006); }
  line(c, [X(0), Y(1.555)], [X(0.006), Y(1.53)], 'rgba(100,55,30,0.6)', k * 0.007);
  c.strokeStyle = '#8d4a3c'; c.lineWidth = k * 0.008; c.beginPath(); c.moveTo(X(-0.024), Y(1.513)); c.quadraticCurveTo(X(0), Y(1.5), X(0.024), Y(1.513)); c.stroke();
}

function till(c: Ctx, x: number, y: number, d: number): void {
  box(c, x - 0.17, x + 0.17, y, y + 0.09, d, d + 0.3, '#2d2f31');
  box(c, x - 0.025, x + 0.025, y + 0.09, y + 0.2, d + 0.1, d + 0.14, '#1f2123');
  box(c, x - 0.17, x + 0.17, y + 0.17, y + 0.41, d + 0.08, d + 0.12, '#26282b');
  sheet(c, facing(d + 0.08), x - 0.15, x + 0.15, y + 0.19, y + 0.39, '#3c4b55');
}
function counter(c: Ctx, x0: number, x1: number, d0: number, d1: number, col: string, r: Rnd, top = '#d9d5cc', high = 0.95): void {
  shadow(c, x0 - 0.05, x1, d0 - 0.1, d1);
  box(c, x0, x1, 0, high, d0, d1, col);
  wood(c, facing(d0), x0, x1, 0.08, high, r, 0.1);
  sheet(c, facing(d0), x0, x1, 0, 0.08, 'rgba(20,14,10,0.6)');
  box(c, x0 - 0.04, x1 + 0.02, high, high + 0.045, d0 - 0.05, d1, top);
}
function menu(c: Ctx, p: Plane, a0: number, a1: number, y0: number, y1: number, title: string, lines: string[]): void {
  sheet(c, p, a0 - 0.04, a1 + 0.04, y0 - 0.04, y1 + 0.04, '#8a5c36');
  sheet(c, p, a0, a1, y0, y1, '#24211f');
  const l = p(a0, y1), e = p(a1, y0), w = e[0] - l[0], h = e[1] - l[1], n = lines.length;
  c.textBaseline = 'middle'; c.fillStyle = '#f3e7cc'; c.textAlign = 'center'; c.font = `800 ${h * 0.15}px Arial, sans-serif`; c.fillText(title, l[0] + w / 2, l[1] + h * 0.13, w * 0.9);
  c.font = `600 ${(h * 0.62) / n}px Arial, sans-serif`;
  lines.forEach((s, i) => { const y = l[1] + h * (0.3 + (i * 0.66) / n), [name, price] = s.split('|'); c.textAlign = 'left'; c.fillText(name, l[0] + w * 0.07, y, w * 0.62); c.textAlign = 'right'; c.fillStyle = '#f0c667'; c.fillText(price, l[0] + w * 0.93, y, w * 0.2); c.fillStyle = '#f3e7cc'; });
}
/** A framed picture of a dish. */
function dish(c: Ctx, p: Plane, a0: number, a1: number, y0: number, y1: number, food: string, r: Rnd): void {
  sheet(c, p, a0 - 0.035, a1 + 0.035, y0 - 0.035, y1 + 0.035, '#7a4c2a');
  sheet(c, p, a0, a1, y0, y1, '#e9dcc2');
  sheet(c, p, a0 + 0.03, a1 - 0.03, y0 + 0.03, y1 - 0.03, '#6b4a33');
  const [x, y] = p((a0 + a1) / 2, (y0 + y1) / 2), rx = Math.abs(p(a1, y0)[0] - p(a0, y0)[0]) * 0.38, ry = Math.abs(p(a0, y0)[1] - p(a0, y1)[1]) * 0.27;
  oval(c, x, y, rx, ry, '#f3f0e8'); oval(c, x, y, rx * 0.76, ry * 0.76, food);
  for (let i = 0; i < 16; i++) { const a = r() * 6.28, q = r() * 0.6; oval(c, x + Math.cos(a) * rx * q, y + Math.sin(a) * ry * q, rx * 0.1, ry * 0.1, ['#4f8f3a', '#f0d38a', '#b3331f', '#7a3d18'][Math.floor(r() * 4)]); }
}
function table(c: Ctx, x: number, d: number, wide = 0.95): void {
  const w = wide / 2, col = '#a86f3f';
  shadow(c, x - w, x + w, d - 0.35, d + 0.75, 0.3);
  const chair = (cx: number, cd: number) => {
    for (const s of [-0.17, 0.17]) box(c, cx + s - 0.018, cx + s + 0.018, 0, 0.45, cd, cd + 0.03, '#6f4526');
    box(c, cx - 0.2, cx + 0.2, 0.43, 0.48, cd, cd + 0.36, '#cdb796');
    for (const s of [-0.18, 0.18]) box(c, cx + s - 0.02, cx + s + 0.02, 0.45, 0.92, cd, cd + 0.03, '#7a4d2b');
    box(c, cx - 0.2, cx + 0.2, 0.7, 0.92, cd, cd + 0.03, '#94602f');
  };
  for (const s of [-1, 1]) chair(x + s * w * 0.5, d + 0.7);
  for (const s of [-1, 1]) for (const e of [0.62, 0.02]) box(c, x + s * (w - 0.05) - 0.025, x + s * (w - 0.05) + 0.025, 0, 0.72, d + e, d + e + 0.04, '#7a4d2b');
  box(c, x - w, x + w, 0.71, 0.76, d, d + 0.68, col);
  // Tissue box, a card with the special of the day, sauce.
  box(c, x - 0.16, x - 0.04, 0.76, 0.84, d + 0.3, d + 0.4, '#d8d3c6'); oval(c, ...at(x - 0.1, 0.87, d + 0.3), 7, 6, '#ffffff');
  box(c, x + 0.02, x + 0.13, 0.76, 0.95, d + 0.3, d + 0.32, '#c2392f'); sheet(c, facing(d + 0.29), x + 0.035, x + 0.115, 0.84, 0.92, '#f6e6c4');
  box(c, x + 0.18, x + 0.22, 0.76, 0.9, d + 0.3, d + 0.33, '#a82318');
  for (const s of [-1, 1]) chair(x + s * w * 0.5, d - 0.35);
}

// --- The four rooms ---

const ROOMS: Record<FrontKind, (c: Ctx, r: Rnd) => void> = {
  mart: (c, r) => {
    room(c, { wall: '#ece7db', floor: '#e4e1d8', joint: 'rgba(120,112,98,0.35)', ceiling: '#efece4' }, r);
    tubes(c); aircon(c, 1);
    const back = facing(3.6);
    rack(c, back, -1.35, 0.75, 0.1, 1.95, ['bottles', 'bottles', 'packs', 'cans', 'mixed', 'bags'], r, { names: 0.3 });
    cooler(c, back, 0.85, 1.55, '#1f84c4', 'Pocori Swet', r); cooler(c, back, 1.58, 2.28, '#1f84c4', 'Aque', r);
    const left = along(-HALF + 0.55);
    sheet(c, facing(1.1), -HALF, -HALF + 0.55, 0, 2.02, '#b9bcbc');
    ([['#2a8fc9', 'Aque'], ['#c62f2b', 'Teh Botul'], ['#c62f2b', 'Colo']] as const).forEach(([col, n], i) => cooler(c, left, 1.1 + i * 0.72, 1.8 + i * 0.72, col, n, r));
    rack(c, facing(0.55), -HALF + 0.06, -HALF + 0.52, 0.08, 1.2, ['bottles', 'bottles', 'bottles', 'cans'], r);
    gondola(c, -1.75, -1.2, 1.3, 2.5, 3.3, ['cans', 'packs', 'cans', 'packs', 'cans'], ['mixed', 'mixed', 'mixed', 'mixed', 'mixed'], r);
    gondola(c, -1.35, -0.28, 1.5, 1.0, 2.3, ['bags', 'bags', 'bags', 'bags', 'bags'], ['packs', 'bags', 'packs', 'bags', 'packs'], r, 0.14);
    // The till, a cupboard of cigarettes behind it.
    rack(c, along(HALF - 0.05), 1.3, 2.6, 0.95, 1.95, ['packs', 'packs', 'packs', 'packs'], r, { back: '#6f4a2c', board: '#94643c' });
    person(c, 1.62, 1.55, { shirt: '#c4302b', band: '#1f58a6' });
    counter(c, 0.98, HALF, 0.7, 1.35, '#dca044', r);
    till(c, 1.18, 0.995, 0.85); rack(c, facing(0.8), 1.95, 2.35, 0.995, 1.25, ['packs'], r, { names: 0 });
    box(c, 2.42, 2.78, 0.995, 1.42, 0.85, 1.2, '#8d9496'); sheet(c, facing(0.84), 2.48, 2.72, 1.18, 1.36, '#34444d');
  },
  coffee: (c, r) => {
    room(c, { wall: '#dcccb2', floor: '#cfc6b6', joint: 'rgba(110,98,80,0.35)', ceiling: '#e8dcc6' }, r);
    spots(c);
    const back = facing(DEPTH);
    menu(c, back, -2.0, -0.35, 1.5, 2.35, 'MENU KOPI', ['Espresso|18', 'Kopi Susu|22', 'Latte|28', 'Teh Tarik|15', 'Roti Bakar|20']);
    for (const y of [1.4, 1.85]) {
      box(c, 0.75, 2.6, y, y + 0.04, DEPTH - 0.3, DEPTH, '#9a673c');
      for (let x = 0.82; x < 2.45; x += 0.2) {
        const p = facing(DEPTH - 0.2), k = r();
        if (y > 1.6 && x < 1.6) { item(c, p, x, y + 0.04, 0.16, 0.27, 'packs', '#a9794a'); oval(c, ...p(x + 0.08, y + 0.17), 5, 6, '#3b2416'); }
        else if (k < 0.3) item(c, p, x, y + 0.04, 0.08, 0.26, 'bottles', '#5a3b22');
        else { const [px, py] = p(x + 0.06, y + 0.09); oval(c, px + 8, py, 5, 5, '#e8e2d6'); oval(c, px + 8, py, 3, 3, '#b8a78a'); poly(c, [p(x, y + 0.14), p(x + 0.12, y + 0.14), p(x + 0.1, y + 0.04), p(x + 0.02, y + 0.04)], k < 0.65 ? '#f1ece2' : '#8a4a2f'); }
      }
    }
    dish(c, along(HALF), 1.2, 1.9, 1.25, 2.0, '#4a2c1a', r);
    sheet(c, along(-HALF), 1.0, 2.6, 1.0, 2.1, '#3a3632'); sheet(c, along(-HALF), 1.08, 1.76, 1.07, 2.03, '#9fb4b8'); sheet(c, along(-HALF), 1.84, 2.52, 1.07, 2.03, '#aebfc0');
    counter(c, 0.9, 2.5, 3.0, 3.6, '#8a5530', r, '#cfcabf');
    box(c, 2.0, 2.4, 0.995, 1.45, 3.1, 3.5, '#9aa0a2'); sheet(c, facing(3.09), 2.05, 2.35, 1.27, 1.39, '#2b2f31'); sheet(c, facing(3.09), 2.1, 2.3, 1.03, 1.2, '#1f2122');
    for (const x of [1.15, 1.5]) for (let i = 0; i < 7; i++) oval(c, ...at(x, 1.01 + i * 0.022, 3.2), 15, 4, i % 2 ? '#e9e4d8' : '#d3cdc0');
    person(c, -0.28, 2.45, { shirt: '#d9cdb6', apron: '#4a3022', cap: '#6d5c4d' });
    counter(c, -2.45, 0.75, 1.75, 2.4, '#92592f', r, '#cfcabf', 1.0);
    // Espresso machine with cups on top, grinder, till, a jar.
    const y = 1.045, p = facing(1.85);
    box(c, -1.75, -0.85, y + 0.06, y + 0.52, 1.85, 2.25, '#b4b9bb'); sheet(c, p, -1.71, -0.89, y + 0.36, y + 0.5, '#dfe2e2'); sheet(c, p, -1.66, -0.94, y + 0.1, y + 0.3, '#3a3d3f');
    for (const x of [-1.5, -1.1]) { sheet(c, p, x - 0.08, x + 0.08, y + 0.39, y + 0.47, '#1d2022'); sheet(c, p, x - 0.05, x + 0.05, y + 0.23, y + 0.32, '#c9cdce'); line(c, p(x - 0.12, y + 0.24), p(x + 0.02, y + 0.26), '#17120e', 5); sheet(c, p, x - 0.035, x + 0.035, y + 0.1, y + 0.17, '#f1ece2'); }
    oval(c, ...p(-1.3, y + 0.43), 8, 8, '#f3f1ea'); sheet(c, p, -1.75, -0.85, y + 0.04, y + 0.09, '#7f8587');
    for (let i = 0; i < 9; i++) sheet(c, p, -1.72 + i * 0.095, -1.645 + i * 0.095, y + 0.525, y + (i % 4 ? 0.6 : 0.67), i % 3 ? '#f4f0e6' : '#d8cfbf');
    box(c, -0.72, -0.52, y, y + 0.3, 1.9, 2.1, '#232425'); poly(c, [p(-0.75, y + 0.52), p(-0.49, y + 0.52), p(-0.56, y + 0.31), p(-0.68, y + 0.31)], 'rgba(82,52,32,0.92)'); sheet(c, p, -0.76, -0.48, y + 0.51, y + 0.55, '#1c1d1e');
    box(c, -2.3, -2.08, y, y + 0.42, 1.9, 2.1, '#8f9597'); box(c, -2.0, -1.88, y, y + 0.16, 1.9, 2.0, '#a5aaac');
    till(c, 0.38, y, 1.85); sheet(c, p, 0.02, 0.11, y, y + 0.14, '#b5793f');
    // Pastry case at the end of the counter.
    const q = facing(1.6); shadow(c, 0.85, 1.5, 1.5, 2.1); box(c, 0.85, 1.55, 0, 0.62, 1.6, 2.1, '#7a4a28'); wood(c, q, 0.85, 1.55, 0, 0.62, r, 0.1);
    sheet(c, q, 0.85, 1.55, 0.62, 1.38, '#ead9b6');
    for (let i = 0; i < 3; i++) { const v = 0.64 + i * 0.25; for (let x = 0.9; x < 1.48; x += 0.115) { const [px, py] = q(x + 0.05, v + 0.045); oval(c, px, py, 8, 6, ['#b86f2c', '#d59a4a', '#8a4b22', '#e0b56a'][Math.floor(r() * 4)]); oval(c, px - 2, py - 2, 4, 2, 'rgba(255,236,190,0.6)'); } sheet(c, q, 0.85, 1.55, v - 0.02, v, '#4a4441'); }
    for (const x of [0.85, 1.535]) sheet(c, q, x, x + 0.018, 0.62, 1.4, '#3a3532'); sheet(c, q, 0.85, 1.55, 1.38, 1.41, '#3a3532');
    // Stools at the bar, a table by the window.
    for (const x of [-2.15, -1.35, -0.55]) { shadow(c, x - 0.15, x + 0.15, 1.25, 1.5); for (const s of [-1, 1]) line(c, at(x + s * 0.09, 0.66, 1.3), at(x + s * 0.16, 0, 1.3), '#5f3b20', 6); line(c, at(x - 0.13, 0.25, 1.3), at(x + 0.13, 0.25, 1.3), '#5f3b20', 4); box(c, x - 0.17, x + 0.17, 0.65, 0.7, 1.2, 1.5, '#b27a48'); }
    table(c, 2.2, 0.75, 1.1);
    for (const x of [-2.1, -0.65, 0.65, 2.2]) pendant(c, x, 2.02, 1.2, 'rgba(196,142,84,0.85)');
  },
  resto: (c, r) => {
    room(c, { wall: '#e3cfae', floor: '#d8cdb9', joint: 'rgba(120,104,80,0.35)', ceiling: '#ead9be', dado: '#9c683c' }, r);
    spots(c); aircon(c, 1); aircon(c, -1);
    const back = facing(DEPTH), FOOD = ['#c4561f', '#d98a2b', '#a33a1c', '#c9a23a'];
    // Shelf of drinks and the hatch to the kitchen.
    rack(c, back, -1.05, -0.05, 1.0, 1.95, ['bottles', 'cans', 'bottles'], r, { back: '#7a4d2b', board: '#a87146' });
    sheet(c, back, 0.05, 1.05, 0.98, 1.95, '#7d8183'); for (let x = 0.1; x < 1; x += 0.12) for (let y = 1.0; y < 1.6; y += 0.1) sheet(c, back, x, x + 0.11, y, y + 0.09, '#a9adac');
    sheet(c, back, 0.15, 0.95, 1.62, 1.9, '#c6cacb'); sheet(c, back, 0.15, 0.95, 1.6, 1.64, '#6a6e70');
    box(c, -1.1, 1.1, 0.95, 1.0, 3.7, DEPTH, '#d8d2c4'); for (const x of [0.2, 0.42, 0.85]) { oval(c, ...at(x, 1.03, 3.8), 14, 5, '#f3efe6'); oval(c, ...at(x, 1.05, 3.8), 9, 4, FOOD[Math.floor(x * 4) % 4]); }
    dish(c, back, -2.15, -1.45, 1.3, 1.95, FOOD[0], r);
    for (let i = 0; i < 3; i++) dish(c, along(-HALF), 0.8 + i * 0.95, 1.4 + i * 0.95, 1.25, 1.95, FOOD[(i + 1) % 4], r);
    menu(c, back, 1.4, 2.6, 1.2, 1.98, 'DAFTAR MENU', ['Nasi Goreng|25', 'Ayam Bakar|30', 'Soto Ayam|22', 'Sate Ayam|28', 'Gado-Gado|20', 'Es Teh|6']);
    table(c, -2.05, 2.6, 0.9); table(c, -0.75, 2.7, 0.9); table(c, 0.85, 2.7, 0.9);
    person(c, -1.45, 2.0, { shirt: '#ece4d4', apron: '#6a4128', long: true, tall: 1.6 }); box(c, -1.38, -1.0, 1.0, 1.02, 1.9, 2.1, '#3a3f44'); box(c, -1.28, -1.2, 1.02, 1.14, 1.95, 2.0, '#d9b06a'); box(c, -1.14, -1.07, 1.02, 1.12, 1.95, 2.0, '#f1ece2');
    table(c, -2.05, 0.95, 1.05); table(c, -0.65, 0.95, 1.05);
    person(c, 2.0, 1.5, { shirt: '#ece4d4', apron: '#6a4128', long: true, tall: 1.6 });
    counter(c, 1.25, HALF, 0.6, 1.25, '#b0763f', r, '#e4e0d6');
    till(c, 2.45, 0.995, 0.75); box(c, 1.62, 1.84, 0.995, 1.24, 0.75, 0.77, '#f1ead9'); for (const [x, y] of [[1.68, 1.18], [1.78, 1.18], [1.68, 1.08], [1.78, 1.08]]) oval(c, ...at(x, y, 0.74), 8, 7, FOOD[Math.floor(x * 10 + y * 9) % 4]);
    till(c, 1.42, 0.995, 0.8);
    for (const [x, d] of [[-2.05, 1.3], [-0.65, 1.3], [1.0, 2.4], [1.55, 1.5]]) pendant(c, x, 2.0, d, '#c99a58');
  },
  store: (c, r) => {
    room(c, { wall: '#d5d0c4', floor: '#cbc7bd', joint: 'rgba(100,94,84,0.4)', ceiling: '#dedad0' }, r);
    tubes(c); aircon(c, 1); aircon(c, -1);
    // Pegboard with pans, brooms and tools along the back.
    const back = facing(3.8);
    sheet(c, back, -2.35, 2.35, 0.1, 2.0, '#aeb0ac');
    for (let x = -2.3; x < 2.35; x += 0.12) line(c, back(x, 0.1), back(x, 2.0), 'rgba(70,74,74,0.32)', 1);
    for (let y = 0.15; y < 2.0; y += 0.12) line(c, back(-2.35, y), back(2.35, y), 'rgba(70,74,74,0.32)', 1);
    for (let i = 0; i < 6; i++) { const x = -2.2 + i * 0.17, col = ['#c93a3a', '#2f78c4', '#e0a034', '#43a05a', '#8a5a34', '#2f78c4'][i]; line(c, back(x, 0.45), back(x, 1.85), col, 4); poly(c, [back(x - 0.08, 0.2), back(x + 0.08, 0.2), back(x + 0.04, 0.47), back(x - 0.04, 0.47)], i % 2 ? '#c89a4a' : col); }
    rack(c, back, -1.0, 0.85, 0.12, 0.9, ['pans', 'pans'], r, { back: '#9a9c98' }); rack(c, back, -1.0, 0.85, 1.55, 1.95, ['pans'], r, { back: '#9a9c98' });
    for (let i = 0; i < 5; i++) { const [x, y] = back(-0.8 + i * 0.37, 1.18); oval(c, x, y, 17, 17, '#26272a'); oval(c, x, y, 12, 12, i % 2 ? '#3c3e42' : '#8a2a24'); line(c, [x, y - 16], [x, y - 40], '#1b1c1e', 5); }
    for (let i = 0; i < 9; i++) { const x = 1.05 + i * 0.14; if (i % 3) { line(c, back(x, 1.3), back(x, 1.8), '#2b5fa8', 4); oval(c, ...back(x, 1.27), 8, 9, '#e4e4de'); } else item(c, back, x - 0.05, 1.45, 0.11, 0.3, 'packs', '#c2453a'); item(c, back, x - 0.05, 0.85, 0.11, 0.28, 'packs', PLASTIC[i % PLASTIC.length]); }
    rack(c, along(-HALF + 0.35), 0.35, 3.4, 0.15, 1.85, ['tubs', 'tubs', 'mixed', 'tubs', 'bowls'], r, { back: '#a5a198' });
    sheet(c, facing(0.35), -HALF, -HALF + 0.35, 0, 1.85, '#b8b5ac');
    rack(c, along(HALF - 0.3), 1.7, 3.5, 0.9, 1.95, ['packs', 'cans', 'packs'], r, { back: '#a5a198' });
    gondola(c, -1.75, -0.65, 1.45, 1.15, 2.7, ['tubs', 'bowls', 'bowls', 'bowls', 'packs'], ['mixed', 'packs', 'mixed', 'packs', 'mixed'], r);
    gondola(c, 0.2, 0.95, 1.45, 1.7, 2.9, ['bottles', 'cans', 'packs', 'packs', 'packs'], ['mixed', 'mixed', 'mixed', 'mixed', 'mixed'], r);
    person(c, 2.0, 1.5, { shirt: '#cdbd98', apron: '#2f3438', long: true, tall: 1.6 });
    counter(c, 1.25, HALF, 0.6, 1.25, '#80502e', r, '#aeb0ae');
    till(c, 2.45, 0.995, 0.75); box(c, 1.42, 1.72, 0.995, 1.13, 0.8, 1.1, '#c5c6c1'); sheet(c, facing(0.79), 1.46, 1.68, 1.03, 1.06, '#33373a'); item(c, facing(0.8), 1.32, 1.0, 0.08, 0.24, 'bottles', '#d58a3a');
  },
};

// --- The glazing in front of it ---

const FRAMES: Record<FrontKind, { col: string; sill: number; wall?: string; tint: number }> = {
  mart: { col: '#8d9294', sill: 0.12, tint: 0 }, coffee: { col: '#34322f', sill: 0.5, wall: '#d9d2c4', tint: 0.04 },
  resto: { col: '#8a9094', sill: 0.07, tint: 0 }, store: { col: '#3b3f44', sill: 0.07, tint: 0.16 },
};

function glazing(c: Ctx, kind: FrontKind, r: Rnd): void {
  const f = FRAMES[kind], Y = (y: number) => H - y * S, X = (k: number) => BAYS[k] * W, transom = Y(2.17), t = 11;
  if (f.tint) { c.fillStyle = `rgba(16,20,24,${f.tint})`; c.fillRect(0, 0, W, H); }
  // The street mirrored in the panes: slanting bands of sky, a different one in each.
  for (let i = 0; i < 5; i++) {
    c.save(); c.beginPath(); c.rect(X(i), 0, X(i + 1) - X(i), H); c.clip();
    for (let k = 0; k < 2; k++) { const x = X(i) + r() * (X(i + 1) - X(i)), w = 26 + r() * 60, g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(235,244,250,0.17)'); g.addColorStop(1, 'rgba(235,244,250,0.02)'); poly(c, [[x, 0], [x + w, 0], [x + w - 170, H], [x - 170, H]], g); }
    c.restore();
  }
  const bar = (x: number, y: number, w: number, h: number) => {
    c.fillStyle = f.col; c.fillRect(x, y, w, h);
    c.fillStyle = 'rgba(255,255,255,0.22)'; if (w > h) c.fillRect(x, y, w, 2); else c.fillRect(x, y, 2, h);
    c.fillStyle = 'rgba(0,0,0,0.32)'; if (w > h) c.fillRect(x, y + h - 2, w, 2); else c.fillRect(x + w - 2, y, 2, h);
  };
  for (const [a, b] of [[0, DOOR], [DOOR + 1, 5]]) {
    const y = Y(f.sill);
    if (f.wall) {
      // A low wall under the windows.
      c.fillStyle = f.wall; c.fillRect(X(a), y, X(b) - X(a), H - y);
      for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(${r() < 0.5 ? '70,58,44' : '255,255,255'},${r() * 0.1})`; c.fillRect(X(a) + r() * (X(b) - X(a) - 26), y + r() * (H - y), 4 + r() * 22, 1 + r() * 3); }
      const g = c.createLinearGradient(0, y, 0, H); g.addColorStop(0, 'rgba(0,0,0,0.2)'); g.addColorStop(0.2, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(50,38,24,0.4)'); c.fillStyle = g; c.fillRect(X(a), y, X(b) - X(a), H - y);
    } else { c.fillStyle = tone(f.col, 0.8); c.fillRect(X(a), y, X(b) - X(a), H - y); }
    bar(X(a), y - t / 2, X(b) - X(a), t);
  }
  bar(0, 0, W, t); bar(0, transom - t / 2, W, t);
  for (let i = 0; i <= 5; i++) bar(Math.max(0, Math.min(W - t, X(i) - t / 2)), 0, t, i === DOOR || i === DOOR + 1 || !i || i === 5 ? H : Y(f.sill));
  // Two door leaves, long handles, kick plates.
  const x0 = X(DOOR) + t / 2, x1 = X(DOOR + 1) - t / 2, mid = (x0 + x1) / 2, s = 14;
  for (const [a, b] of [[x0, mid], [mid, x1]]) { bar(a, transom, s, H - transom); bar(b - s, transom, s, H - transom); bar(a, transom + t / 2, b - a, s); bar(a, H - 20, b - a, 20); }
  c.fillStyle = '#101112'; c.fillRect(mid - 1, transom, 2, H - transom);
  for (const e of [-1, 1]) { const x = mid + e * 20 - 5; c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x + 3, Y(1.28) + 3, 10, 70); c.fillStyle = '#c3c7c8'; c.fillRect(x, Y(1.28), 10, 70); c.fillStyle = '#f0f2f2'; c.fillRect(x + 1, Y(1.28), 3, 70); }
  // The open sign on its string.
  const sx = (mid + x1) / 2, sy = Y(1.52);
  line(c, [sx - 24, sy - 13], [sx, sy - 40], '#5a5a58', 1.5); line(c, [sx + 24, sy - 13], [sx, sy - 40], '#5a5a58', 1.5);
  c.fillStyle = '#b8261f'; c.fillRect(sx - 40, sy - 15, 80, 32); c.fillStyle = '#fbf8f0'; c.fillRect(sx - 37, sy - 12, 74, 26);
  c.fillStyle = '#b8261f'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 21px Arial, sans-serif'; c.fillText('BUKA', sx, sy + 2);
}

/** All four fronts on one sheet. */
export function paintFronts(c: Ctx, _w: number, _h: number, r: Rnd): void {
  KINDS.forEach((kind, i) => {
    c.save();
    c.translate((i % 2) * W, Math.floor(i / 2) * H);
    c.beginPath(); c.rect(0, 0, W, H); c.clip();
    ROOMS[kind](c, r);
    glazing(c, kind, r);
    c.restore();
  });
}

/** Stocked boards on their own, side by side without a seam: 4.5 m of them, 2.5 m high. */
export function paintShelves(c: Ctx, w: number, h: number, r: Rnd): void {
  rack(c, (a, y) => [(a / 4.5) * w, h - (y / 2.5) * h], 0, 4.5, 0, 2.5, ['bottles', 'packs', 'bags', 'mixed', 'cans', 'packs'], r, { names: 0.2 });
}

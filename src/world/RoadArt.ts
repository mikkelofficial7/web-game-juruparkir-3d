// Signs of the big roads, painted at startup on one sheet: direction boards, toll gate
// boards and the round, square and three-cornered traffic signs. The places on the boards
// are the ones OpenStreetMap gives for that ramp.

type Ctx = CanvasRenderingContext2D;
export const ROAD_SHEET = [2048, 1024] as const;

/** Where toll roads lead to, as mapped on their ramps (the most common ones). */
const PLACES = [
  'Cawang', 'Pluit', 'Kebon Jeruk', 'Tanjung Priok', 'Lingkar Luar', 'Grogol', 'Serpong', 'Jatinegara', 'Tangerang', 'Semanggi', 'Pondok Pinang', 'Ciledug',
  'Tanah Kusir', 'Pondok Indah', 'Tebet', 'Jakarta', 'Cijantung', 'Andara', 'Mampang Prapatan', 'Angke', 'Pasar Minggu', 'Joglo', 'Cibubur', 'Tomang',
  'Pondok Labu', 'TMII', 'Fatmawati', 'Cipete', 'Pondok Kelapa', 'Bambu Apus', 'Bintaro', 'Kembangan', 'Cilandak', 'Slipi', 'Pondok Gede', 'Soekarno-Hatta',
  'Meruya', 'Ancol', 'Halim PK', 'Kapuk', 'Bekasi', 'Pulo Gebang', 'Bogor', 'Rawamangun',
] as const;
const COLS = 6, BW = 338, BH = 84;
const place = (name: string): number => (PLACES as readonly string[]).indexOf(name.replace(' - ', '-'));
export const knowsPlace = (name: string): boolean => place(name) >= 0;

/** Square signs, 124 px each, below the boards. */
const SMALL = ['noEntry', 'noWalk', 'max80', 'max60', 'max40', 'high', 'zebra', 'rail', 'stop', 'noStop', 'school', 'curve', 'signals', 'merge', 'keepLeft', 'cross'] as const;
export type RoadSign = (typeof SMALL)[number];
const S = 124, S_TOP = 8 * (BH + 4);
const WIDE = { gate: [0, S_TOP + S + 8, 1000, 100], etoll: [1010, S_TOP + S + 8, 420, 100], layang: [1440, S_TOP + S + 8, 420, 100] } as const;

const uv = (x: number, y: number, w: number, h: number): number[] => {
  const [W, H] = ROAD_SHEET, u0 = (x + 1) / W, u1 = (x + w - 1) / W, v0 = 1 - (y + h - 1) / H, v1 = 1 - (y + 1) / H;
  return [u0, v0, u1, v0, u1, v1, u0, v1];
};
/** Corners for `MeshBatch.quad`: bottom left, bottom right, top right, top left. */
export const placeBoardUV = (name: string): number[] => { const i = Math.max(0, place(name)); return uv((i % COLS) * (BW + 3), Math.floor(i / COLS) * (BH + 4), BW, BH); };
export const roadSignUV = (s: RoadSign): number[] => uv(SMALL.indexOf(s) * (S + 4), S_TOP, S, S);
export const wideUV = (k: keyof typeof WIDE): number[] => uv(...(WIDE[k] as unknown as [number, number, number, number]));
export const PLACE_RATIO = BW / BH;

const SANS = '"Arial Narrow", Arial, sans-serif';
const text = (c: Ctx, s: string, x: number, y: number, size: number, ink: string, max = 999, align: CanvasTextAlign = 'center') => {
  c.fillStyle = ink; c.textAlign = align; c.textBaseline = 'middle'; c.font = `700 ${size}px ${SANS}`; c.fillText(s, x, y, max);
};
const board = (c: Ctx, x: number, y: number, w: number, h: number, bg: string, ink = '#ffffff') => {
  c.fillStyle = bg; c.fillRect(x, y, w, h);
  c.strokeStyle = ink; c.lineWidth = 3; c.beginPath(); c.roundRect(x + 6, y + 6, w - 12, h - 12, 9); c.stroke();
};
const arrow = (c: Ctx, x: number, y: number, r: number, ink: string) => {
  c.fillStyle = ink; c.beginPath();
  for (const [u, v] of [[0, -1], [0.75, -0.1], [0.28, -0.1], [0.28, 1], [-0.28, 1], [-0.28, -0.1], [-0.75, -0.1]]) c.lineTo(x + u * r, y + v * r);
  c.fill();
};
const disc = (c: Ctx, r: number, ink: string) => { c.fillStyle = ink; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); };
const ring = (c: Ctx) => { disc(c, 60, '#f4f4f2'); disc(c, 57, '#c8141c'); disc(c, 44, '#f4f4f2'); };
const bar = (c: Ctx) => { c.save(); c.rotate(Math.PI / 4); c.fillStyle = '#c8141c'; c.fillRect(-50, -6, 100, 12); c.restore(); };
const diamond = (c: Ctx) => {
  for (const [r, ink] of [[60, '#17181a'], [56, '#f5b90f']] as const) { c.fillStyle = ink; c.beginPath(); for (const [u, v] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) c.lineTo(u * r, v * r); c.fill(); }
};
/** Somebody walking. */
const walker = (c: Ctx, ink: string, k = 1) => {
  c.save(); c.scale(k, k); c.fillStyle = c.strokeStyle = ink; c.lineWidth = 7; c.lineCap = 'round';
  c.beginPath(); c.arc(2, -27, 6, 0, 7); c.fill();
  for (const l of [[[0, -16], [-2, 6]], [[-2, 6], [11, 28]], [[-2, 6], [-13, 28]], [[0, -13], [13, -1]], [[0, -13], [-13, 0]]]) { c.beginPath(); c.moveTo(l[0][0], l[0][1]); c.lineTo(l[1][0], l[1][1]); c.stroke(); }
  c.restore();
};
const line = (c: Ctx, ink: string, w: number, ...p: Array<[number, number]>) => { c.strokeStyle = ink; c.lineWidth = w; c.lineJoin = 'round'; c.beginPath(); for (const [x, y] of p) c.lineTo(x, y); c.stroke(); };
const INK = '#17181a';
const DRAW: Record<RoadSign, (c: Ctx) => void> = {
  noEntry: (c) => { disc(c, 60, '#f4f4f2'); disc(c, 57, '#c8141c'); c.fillStyle = '#ffffff'; c.fillRect(-38, -10, 76, 20); },
  noWalk: (c) => { ring(c); walker(c, INK, 0.95); bar(c); },
  max80: (c) => { ring(c); text(c, '80', 0, 4, 58, INK); },
  max60: (c) => { ring(c); text(c, '60', 0, 4, 58, INK); },
  max40: (c) => { ring(c); text(c, '40', 0, 4, 58, INK); },
  high: (c) => { ring(c); text(c, '4,5 m', 0, 3, 32, INK); c.fillStyle = INK; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, s * 20); c.lineTo(-9, s * 36); c.lineTo(9, s * 36); c.fill(); } },
  zebra: (c) => { c.fillStyle = '#f4f4f2'; c.fillRect(-60, -60, 120, 120); c.fillStyle = '#1c57a5'; c.fillRect(-56, -56, 112, 112); c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(0, -46); c.lineTo(46, 40); c.lineTo(-46, 40); c.fill(); walker(c, INK, 0.78); },
  rail: (c) => { diamond(c); for (const x of [-8, 8]) line(c, INK, 5, [x, -28], [x, 28]); for (const y of [-20, -7, 7, 20]) line(c, INK, 5, [-18, y], [18, y]); },
  stop: (c) => { for (const [r, ink] of [[60, '#f4f4f2'], [55, '#c8141c']] as const) { c.fillStyle = ink; c.beginPath(); for (let i = 0; i < 8; i++) c.lineTo(Math.cos((i + 0.5) * Math.PI / 4) * r, Math.sin((i + 0.5) * Math.PI / 4) * r); c.fill(); } text(c, 'STOP', 0, 3, 40, '#ffffff'); },
  noStop: (c) => { ring(c); text(c, 'S', 0, 4, 66, INK); bar(c); },
  school: (c) => { diamond(c); c.save(); c.translate(-13, 0); walker(c, INK, 0.72); c.translate(24, 4); walker(c, INK, 0.62); c.restore(); },
  curve: (c) => { diamond(c); line(c, INK, 9, [-8, 32], [-8, 4], [14, -14]); c.fillStyle = INK; c.beginPath(); c.moveTo(26, -26); c.lineTo(3, -20); c.lineTo(20, -2); c.fill(); },
  signals: (c) => { diamond(c); c.fillStyle = INK; c.fillRect(-13, -34, 26, 68); for (const [y, ink] of [[-21, '#e0342b'], [0, '#f5d020'], [21, '#35c266']] as const) { c.fillStyle = ink; c.beginPath(); c.arc(0, y, 8, 0, 7); c.fill(); } },
  merge: (c) => { diamond(c); line(c, INK, 9, [0, 34], [0, -20]); line(c, INK, 8, [-20, 26], [-2, 2]); c.fillStyle = INK; c.beginPath(); c.moveTo(0, -40); c.lineTo(-12, -18); c.lineTo(12, -18); c.fill(); },
  keepLeft: (c) => { disc(c, 60, '#f4f4f2'); disc(c, 57, '#1c57a5'); c.save(); c.rotate(-2.36); arrow(c, 0, 0, 40, '#ffffff'); c.restore(); },
  cross: (c) => { for (const a of [0.6, -0.6]) { c.save(); c.rotate(a); c.fillStyle = '#c8141c'; c.fillRect(-60, -12, 120, 24); c.fillStyle = '#f7f7f5'; c.fillRect(-57, -9, 114, 18); c.restore(); } },
};

export function paintRoads(c: Ctx, w: number, h: number): void {
  c.clearRect(0, 0, w, h);
  PLACES.forEach((name, i) => {
    const x = (i % COLS) * (BW + 3), y = Math.floor(i / COLS) * (BH + 4);
    board(c, x, y, BW, BH, '#0c6b43');
    text(c, name.toUpperCase(), x + 22, y + BH / 2 + 2, 42, '#ffffff', BW - 84, 'left');
    arrow(c, x + BW - 36, y + BH / 2, 24, '#ffffff');
  });
  SMALL.forEach((k, i) => { c.save(); c.translate(i * (S + 4) + S / 2, S_TOP + S / 2); DRAW[k](c); c.restore(); });
  const [g, e, l] = [WIDE.gate, WIDE.etoll, WIDE.layang];
  c.fillStyle = '#123f86'; c.fillRect(...g); text(c, 'GERBANG TOL', g[0] + g[2] / 2, g[1] + 54, 78, '#ffffff');
  c.fillStyle = '#f2b20c'; c.fillRect(...e); text(c, 'KHUSUS E-TOL', e[0] + e[2] / 2, e[1] + 53, 56, '#123f86', 390);
  board(c, ...l, '#1c57a5'); text(c, 'JALAN LAYANG', l[0] + l[2] / 2, l[1] + 53, 52, '#ffffff', 380);
}

/** A railway track from above: ballast with concrete sleepers across. One picture is 1.2 m along (two sleepers) and 2.6 m across. */
export function paintTrack(c: Ctx, w: number, h: number, r: () => number): void {
  c.fillStyle = '#7d766c'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) {
    const k = 78 + r() * 92, s = 2 + r() * 5;
    c.fillStyle = `rgb(${k + 8},${k},${k - 10})`;
    c.beginPath(); c.ellipse(r() * w, r() * h, s, s * (0.5 + r() * 0.4), r() * 3, 0, 7); c.fill();
  }
  for (const y of [h * 0.25, h * 0.75]) {
    c.fillStyle = 'rgba(30,26,22,0.45)'; c.fillRect(w * 0.1, y - h * 0.105, w * 0.8, h * 0.225);
    c.fillStyle = '#b3aea4'; c.fillRect(w * 0.11, y - h * 0.1, w * 0.78, h * 0.19);
    for (let i = 0; i < 90; i++) { const k = 140 + r() * 50; c.fillStyle = `rgba(${k},${k - 8},${k - 20},0.35)`; c.fillRect(w * 0.11 + r() * w * 0.76, y - h * 0.1 + r() * h * 0.17, 3 + r() * 8, 2 + r() * 3); }
    // Rust round the rails.
    for (const x of [0.29, 0.71]) { c.fillStyle = 'rgba(112,66,38,0.55)'; c.fillRect(w * x - w * 0.045, y - h * 0.1, w * 0.09, h * 0.19); }
  }
}

/** Concrete cast on site, as decks, walls and piers are: panels 1.5 m wide, tie holes, rain streaks. One picture is 3 m. */
export function paintCast(c: Ctx, w: number, h: number, r: () => number): void {
  c.fillStyle = '#cfcdc6'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) {
    const k = 150 + r() * 90, x = r() * w, y = r() * h, s = 12 + r() * 50, g = c.createRadialGradient(x, y, 0, x, y, s);
    g.addColorStop(0, `rgba(${k},${k - 2},${k - 8},0.16)`); g.addColorStop(1, `rgba(${k},${k - 2},${k - 8},0)`);
    // Over the edges too, so it repeats without a seam.
    for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { c.save(); c.translate(dx, dy); c.fillStyle = g; c.fillRect(x - s, y - s, s * 2, s * 2); c.restore(); }
  }
  for (let i = 0; i < 5000; i++) { const k = 120 + r() * 110; c.fillStyle = `rgba(${k},${k},${k - 6},0.25)`; c.fillRect(r() * w, r() * h, 1 + r() * 1.6, 1 + r() * 1.6); }
  for (let i = 0; i < 16; i++) { const x = r() * w, k = 3 + r() * 9, a = 0.03 + r() * 0.05; c.fillStyle = `rgba(60,58,50,${a})`; c.fillRect(x, 0, k, h); }
  c.fillStyle = 'rgba(70,68,62,0.4)';
  for (const u of [0, 0.5]) { c.fillRect(w * u, 0, 1.6, h); c.fillRect(0, h * u, w, 1.6); }
  for (const u of [0.12, 0.38, 0.62, 0.88]) for (const v of [0.25, 0.75]) { c.beginPath(); c.arc(w * u, h * v, 2.6, 0, 7); c.fill(); }
}

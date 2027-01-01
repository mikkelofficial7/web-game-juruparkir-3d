// The sale boards hanging in the clothes and shoe shops people walk into (see Shop): four looks, each
// with two wordings and its own figures, on one small sheet. A board is put together from a wording and
// the figures of its percentage, so any percentage can be on it. Under them, the name over the fitting room.

type Ctx = CanvasRenderingContext2D;

export const SALE_SHEET = [1024, 1152] as const;
/** A look takes two rows of this height: its figures 0-9 and %, then its two wordings. */
const ROW = 128, DIGIT = 90, PERCENT = 1024 - DIGIT * 10;

interface Look { bg: string; ink: string; figure: string; words: readonly [string, string]; /** The board's edge, as 0xrrggbb. */ edge: number }
export const LOOKS: readonly Look[] = [
  { bg: '#d2121c', ink: '#ffffff', figure: '#ffe24a', words: ['SALE', 'BIG SALE'], edge: 0xffffff },
  { bg: '#ffd21c', ink: '#7c0d16', figure: '#c4121c', words: ['DISCOUNT UP TO', 'DISKON HINGGA'], edge: 0xc4121c },
  { bg: '#faf6ee', ink: '#1c1b1e', figure: '#d2121c', words: ['DISCOUNT', 'SPECIAL SALE'], edge: 0xd2121c },
  { bg: '#17181c', ink: '#ffffff', figure: '#ffcf33', words: ['SALE UP TO', 'HEMAT HINGGA'], edge: 0xc9a24a },
];
/** Looks that name the most it can be rather than what it is: those have the higher figures. */
export const UP_TO: readonly number[] = [1, 3];

const uv = (x: number, y: number, w: number, h: number, m = 2): number[] => {
  const [W, H] = SALE_SHEET, u0 = (x + m) / W, u1 = (x + w - m) / W, v0 = 1 - (y + h - m) / H, v1 = 1 - (y + m) / H;
  return [u0, v0, u1, v0, u1, v1, u0, v1];
};
export const saleWords = (look: number, k: 0 | 1): number[] => uv(k * 512, look * ROW * 2 + ROW, 512, ROW);
/** The figures of a percentage, the sign last, and how wide each is for its height. */
export function saleFigures(look: number, percent: number): Array<{ uv: number[]; wide: number }> {
  const y = look * ROW * 2;
  return [...[...String(Math.round(percent))].map((d) => ({ uv: uv(+d * DIGIT, y, DIGIT, ROW), wide: DIGIT / ROW })), { uv: uv(DIGIT * 10, y, PERCENT, ROW), wide: PERCENT / ROW }];
}
/** The board over the fitting room, 1 m wide to 0.15 m high. */
export const fittingSign = (): number[] => uv(0, LOOKS.length * ROW * 2, 853, ROW);
/** A spot of the plain board. */
export const salePlain = (look: number): number[] => uv(1000, look * ROW * 2 + ROW + 4, 12, 6);

export function paintSale(c: Ctx): void {
  const font = '"Arial Black", "Helvetica Neue", Arial, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  LOOKS.forEach((l, i) => {
    const y = i * ROW * 2;
    c.fillStyle = l.bg;
    c.fillRect(0, y, SALE_SHEET[0], ROW * 2);
    c.fillStyle = l.figure;
    c.font = `900 122px ${font}`;
    for (let d = 0; d <= 10; d++) c.fillText(d < 10 ? String(d) : '%', d < 10 ? (d + 0.5) * DIGIT : DIGIT * 10 + PERCENT / 2, y + ROW * 0.54, d < 10 ? DIGIT - 6 : PERCENT - 6);
    c.fillStyle = l.ink;
    c.font = `900 88px ${font}`;
    l.words.forEach((w, k) => c.fillText(w, k * 512 + 256, y + ROW * 1.54, 470));
  });
  const y = LOOKS.length * ROW * 2;
  c.fillStyle = '#590404';
  c.fillRect(0, y, SALE_SHEET[0], ROW);
  c.fillStyle = '#ffffff';
  c.fillText('KAMAR PAS', 426, y + ROW * 0.54, 780);
}

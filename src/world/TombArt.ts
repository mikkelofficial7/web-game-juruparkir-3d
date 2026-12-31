// Lettering cut into headstones, painted once on one sheet of white letters (each stone
// tints them gold, black or red). Every name is made up from common ones: no real person.

/** Across: different people, picked per grave by where it stands (Materials, `inscription`). Down: kinds of grave. */
export const TOMB_SHEET = { cols: 4, rows: 5, cell: 256 };
export type Inscription = 'muslim' | 'muslim2' | 'christian' | 'hero' | 'colonial';
const ROWS: Inscription[] = ['muslim', 'muslim2', 'christian', 'hero', 'colonial'];

const PEOPLE: Record<Inscription, Array<[name: string, second: string, born: string, died: string]>> = {
  muslim: [['AHMAD', 'bin SALIM', '12-3-1948', '7-9-2014'], ['SITI ROHANI', 'binti KARTA', '4-8-1952', '21-1-2019'], ['SLAMET', 'bin WIRYO', '30-6-1939', '2-11-2008'], ['NURLELA', 'binti HASAN', '17-5-1961', '15-6-2021']],
  muslim2: [['H. MARZUKI', 'bin DJAELANI', '9-10-1936', '28-2-2005'], ['SUMIATI', 'binti TARMO', '1-1-1945', '19-8-2012'], ['JOKO', 'bin SASTRO', '25-12-1957', '3-4-2020'], ['HJ. MARYAM', 'binti USMAN', '6-7-1941', '11-10-2017']],
  christian: [['YOHANES', 'SANTOSO', '24-6-1944', '5-3-2011'], ['MARIA', 'LESTARI', '15-8-1950', '30-9-2018'], ['PETRUS', 'SITUMEANG', '2-2-1938', '18-12-2003'], ['THERESIA', 'WIDJAJA', '1-10-1955', '27-7-2016']],
  hero: [['SOEKARDI', 'KOPRAL', '1924', '1947'], ['M. TOHIR', 'SERSAN', '1921', '1949'], ['WAGIMAN', 'PRAJURIT', '1927', '1948'], ['ABD. RACHIM', 'LETNAN', '1919', '1946']],
  colonial: [['J. VAN DIJK', 'Koopman', '1791', '1843'], ['A. M. DE VRIES', 'geb. Smit', '1812', '1856'], ['P. JANSEN', 'Kapitein', '1768', '1821'], ['C. BAKKER', 'Predikant', '1803', '1869']],
};
const HEAD: Record<Inscription, string[]> = {
  muslim: ["Inna lillahi wa inna", "ilaihi raji'un"], muslim2: ['Telah berpulang', 'ke rahmatullah'], christian: ['Istirahat dalam damai'], hero: ['PAHLAWAN'], colonial: ['HIER RUST'],
};

export function paintTombs(ctx: CanvasRenderingContext2D): void {
  const S = TOMB_SHEET.cell;
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ROWS.forEach((kind, row) => PEOPLE[kind].forEach(([name, second, born, died], col) => {
    const x = (col + 0.5) * S, y = row * S;
    const put = (t: string, at: number, size: number, style = '') => {
      ctx.font = `${style} ${size}px Georgia, "Times New Roman", serif`;
      ctx.fillText(t, x, y + at, S * 0.88);
    };
    const old = kind === 'hero' || kind === 'colonial';
    HEAD[kind].forEach((t, i) => put(t, 34 + i * 24, old ? 28 : 21, old ? 'bold' : 'italic'));
    ctx.fillRect(x - S * 0.3, y + 78, S * 0.6, 2.5);
    put(name, 108, 34, 'bold');
    put(second, 142, 26, kind === 'colonial' ? 'italic' : '');
    if (old) put(`${born}  –  ${died}`, 188, 28);
    else {
      put(kind === 'christian' ? `* ${born}` : `Lahir  ${born}`, 184, 23);
      put(kind === 'christian' ? `† ${died}` : `Wafat  ${died}`, 214, 23);
    }
    ctx.fillRect(x - S * 0.3, y + 236, S * 0.6, 2.5);
  }));
}

/** Texture corners of the first person of a kind; the shader moves on to another. */
export function inscriptionUV(kind: Inscription): number[] {
  const { cols, rows } = TOMB_SHEET, r = ROWS.indexOf(kind), v = 1 - (r + 1) / rows, e = 0.002;
  return [e, v + e, 1 / cols - e, v + e, 1 / cols - e, v + 1 / rows - e, e, v + 1 / rows - e];
}

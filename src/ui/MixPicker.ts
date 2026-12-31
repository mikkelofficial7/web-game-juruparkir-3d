// "Batangan" in a clothes shop: hat, shirt, trousers, shoes and what is carried chosen one by one. The figure is
// a pile of pictures, one of each piece (`npm run avatars`), so nothing has to be drawn in 3D here.

import { type Mix, type Part, PART_LABELS, PARTS, type Piece, pieceById, PIECES, hasPiece, isShorts } from '../game/Character';
import { formatRupiah } from '../game/utils';
import { onLanguage, t } from '../i18n';

const ARROW = { prev: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7' };
const pictureOf = (p: Part, id: string): string => `./avatars/part-${p}-${id}.webp`;

function make<K extends keyof HTMLElementTagNameMap>(tag: K, className: string): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  el.className = className;
  return el;
}

export class MixPicker {
  private rows = {} as Record<Part, { row: HTMLElement; name: HTMLElement; note: HTMLElement; img: HTMLImageElement }>;
  private mix!: Mix;
  private has: readonly string[] = [];

  constructor(private box: HTMLElement, private onPick: (m: Mix) => void) {
    const stage = make('div', 'outfit-stage mix-stage'), list = make('div', 'mix-rows');
    stage.setAttribute('aria-hidden', 'true');
    for (const p of PARTS) {
      const row = make('div', 'mix-row'), text = make('span', 'mix-text'), name = make('strong', ''), note = make('small', ''), img = make('img', `mix-${p}`);
      row.tabIndex = 0;
      row.setAttribute('role', 'group');
      text.setAttribute('aria-live', 'polite');
      text.append(note, name);
      row.append(this.arrow(p, 'prev'), text, this.arrow(p, 'next'));
      row.addEventListener('keydown', (e) => this.onKey(e, p));
      onLanguage(() => row.setAttribute('aria-label', t(PART_LABELS[p])));
      img.alt = '';
      img.draggable = false;
      stage.append(img);
      list.append(row);
      this.rows[p] = { row, name, note, img };
    }
    box.replaceChildren(stage, list);
  }

  /** Beginning with these pieces on; those among `has` cost nothing. */
  show(mix: Mix, has: readonly string[]): void {
    this.mix = { ...mix };
    this.has = has;
    for (const p of PARTS) this.fill(p);
    this.onPick(this.mix);
  }

  focus(): void {
    this.rows.hat.row.focus({ preventScroll: true });
  }

  private arrow(p: Part, side: 'prev' | 'next'): HTMLButtonElement {
    const b = make('button', `outfit-step ${side}`);
    b.type = 'button';
    b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ARROW[side]}"/></svg>`;
    onLanguage(() => b.setAttribute('aria-label', `${t(PART_LABELS[p])}: ${side === 'prev' ? t('sebelumnya') : t('berikutnya')}`));
    b.addEventListener('click', () => this.turn(p, side === 'prev' ? -1 : 1));
    return b;
  }

  /** The piece `step` places on, round and round. */
  private beside(p: Part, step: number): Piece {
    const all = PIECES[p], at = all.findIndex((x) => x.id === this.mix[p]);
    return all[(at + step + all.length) % all.length];
  }

  private turn(p: Part, step: number): void {
    this.mix = { ...this.mix, [p]: this.beside(p, step).id };
    this.fill(p);
    this.onPick(this.mix);
  }

  private fill(p: Part): void {
    const { row, name, note, img } = this.rows[p], { id, label, price } = pieceById(p, this.mix[p]), own = hasPiece(this.has, p, id);
    row.classList.toggle('own', own); // nothing to buy: its text is greyed
    name.textContent = t(label);
    note.textContent = own && id ? `${t(PART_LABELS[p])} · ${t('Sudah punya')}` : t(PART_LABELS[p]);
    if (!own) {
      const tag = make('b', 'mix-price');
      tag.textContent = formatRupiah(price);
      note.append(' ', tag);
    }
    img.hidden = !id;
    if (id) img.src = pictureOf(p, id);
    // A shoe goes over a bare leg, but under long trousers.
    if (p === 'bottom') this.rows.shoes.img.style.zIndex = isShorts(id) ? '2' : '0';
    for (const step of [-1, 1]) {
      const next = this.beside(p, step).id;
      if (next) new Image().src = pictureOf(p, next); // there at once when it is asked for
    }
  }

  private onKey(e: KeyboardEvent, p: Part): void {
    const side = { ArrowLeft: -1, ArrowRight: 1 }[e.key], line = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (side) this.turn(p, side);
    else if (line) this.rows[PARTS[(PARTS.indexOf(p) + line + PARTS.length) % PARTS.length]].row.focus();
    else return;
    e.preventDefault();
    e.stopPropagation();
  }
}
